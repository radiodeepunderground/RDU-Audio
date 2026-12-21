"""Install only on a dedicated private, single-service Docker Compose lab."""
import argparse
from contextlib import ExitStack
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess as sp
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = '/var/azuracast/www/plugins/rdu-beta'
SO = '/usr/lib/ladspa/rdubeta.so'
PROGRAMS = ['station_1:station_1_backend', 'station_1:station_1_frontend']


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


# Only known PHP diagnostics are safe to display. Never forward raw container output.
STATION_ERRORS = {
    'Docker CLI only':
        'Utilisez la ligne de commande dans Docker avec un compte non privilégié',
    'Require one started private Icecast/Liquidsoap station #1, no pending changes or live DJ':
        'Une seule station privée Icecast/Liquidsoap nº 1 doit être démarrée, sans modification en attente ni DJ en direct',
    'Require shared encoders':
        'Activez les encodeurs partagés',
    'Require exactly one super administrator':
        'Un seul super administrateur est requis',
    'Require one default AutoDJ MP3 mount':
        'Un point de montage MP3 AutoDJ par défaut est requis',
    'Unsafe station paths or ownership':
        'Chemins ou propriétaire de la station non sécurisés',
    'Occupied custom section or unexpected LADSPA graph':
        'Section personnalisée occupée ou chaîne LADSPA inattendue',
    'Graph differs from native rendering':
        'La chaîne diffère de la configuration générée par AzuraCast',
    'State changed':
        'L’état de la station a changé',
    'Graph changed since preflight':
        'La chaîne a changé depuis le contrôle préalable',
    'Unexpected output graph':
        'Chaîne de sortie inattendue',
    'Original graph no longer matches':
        'La chaîne d’origine ne correspond plus',
    'Cannot create private settings':
        'Impossible de créer le répertoire privé des réglages',
    'Liquidsoap rejected proposed graph':
        'Liquidsoap a refusé la chaîne proposée',
    'Concurrent change':
        'Modification simultanée détectée',
    'Persistence conflict':
        'Conflit lors de l’enregistrement',
    'Write failed':
        'Échec de l’écriture',
}


def docker(*args, data=None, timeout=120, out=sp.PIPE):
    p = sp.run(['docker', *map(str, args)], input=data, stdout=out, stderr=sp.PIPE, timeout=timeout)
    if p.returncode:
        # Never echo Compose output, environment, passwords or station graphs.
        reason = re.search(rb'^RDU: ([a-zA-Z0-9 ,.#/()-]+)$', p.stderr, re.M)
        key = reason[1].decode() if reason else ''
        if key in STATION_ERRORS:
            raise RuntimeError(message(key, STATION_ERRORS[key]))
        raise RuntimeError(message(f'Docker {args[0]} failed ({p.returncode})',
                                   f'Échec de Docker {args[0]} ({p.returncode})'))
    return (p.stdout or b'').decode().strip()


def inspect(name):
    return json.loads(docker('container', 'inspect', name))[0]


def sha(path):
    with path.open('rb') as f:
        h = hashlib.sha256()
        for block in iter(lambda: f.read(1048576), b''):
            h.update(block)
    return h.hexdigest()


def station(container, mode='inspect', expected='', original=None, target=''):
    original = original or {}
    return json.loads(docker('exec', '-i', '-u', 'azuracast',
        '-e', 'RDU_MODE='+mode, '-e', 'RDU_EXPECT='+expected,
        '-e', 'RDU_TARGET='+target,
        '-e', 'RDU_NULL='+str(int(original.get('null', False))),
        '-e', 'RDU_ORIGINAL='+original.get('hash', ''), container, 'php',
        data=(ROOT/'tools/station.php').read_bytes()))


def wait_ready(cid):
    for _ in range(90):
        try:
            status = docker('exec', cid, 'supervisorctl', 'status', 'php-fpm', *PROGRAMS)
            if status.count('RUNNING') == 3:
                return
        except RuntimeError:
            pass
        time.sleep(1)
    raise RuntimeError(message('PHP, AutoDJ or Icecast unavailable', 'PHP, AutoDJ ou Icecast indisponible'))


def isolation(info):
    host = info['HostConfig']
    require(not host['Privileged'] and host['RestartPolicy']['Name'] in ('no', ''),
            message('Require unprivileged private lab with restart disabled', 'Utilisez un banc privé sans privilèges ni redémarrage automatique'))
    ports = host.get('PortBindings') or {}
    network = host['NetworkMode']
    require((network == 'none' and not ports) or
            (network == 'bridge' and ports and all(v and all(b['HostIp'] in ('127.0.0.1', '::1')
                for b in v) for v in ports.values())), message('Require network none or bridge with loopback only', 'Le réseau doit être en mode none ou bridge avec des ports limités à la boucle locale'))
    require(not host.get('PublishAllPorts') and not host.get('VolumesFrom'), message('Unsafe port or volume inheritance', 'Publication de ports ou héritage de volumes non sécurisé'))


def plan(info):
    isolation(info)
    labels = info['Config']['Labels']
    project = labels['com.docker.compose.project']
    files = [Path(p) for p in labels['com.docker.compose.project.config_files'].split(',')]
    require(all(p.is_absolute() and p.is_file() for p in files), message('Local Compose files required', 'Fichiers Compose locaux requis'))
    model = json.loads(docker('compose', '-p', project, *[x for f in files for x in ('-f', f)],
                              'config', '--format', 'json'))
    require(list(model['services']) == ['web'], message('Require a dedicated web-only Compose project', 'Le projet Compose dédié doit contenir uniquement le service web'))
    service = model['services']['web']
    require(not set(service).intersection({'build','depends_on','volumes_from','extends','devices',
        'secrets','configs','links','privileged','deploy','profiles'}),
        message('Unsupported service options', 'Options de service non prises en charge'))
    require(service.get('network_mode') == info['HostConfig']['NetworkMode'] and
            service.get('restart', 'no') == 'no', message('Compose network or restart drift', 'Le réseau ou le redémarrage automatique diffère de la configuration Compose'))
    require(service.get('image','').startswith('ghcr.io/azuracast/azuracast:') and
            docker('image','inspect','-f','{{.Id}}',service['image']) == info['Image'],
            message('Require original local AzuraCast image, no tag drift', 'Utilisez l’image AzuraCast locale d’origine avec une étiquette inchangée'))
    paths = {}
    volumes = {}
    for item in service['volumes']:
        target = item['target']
        if item['type'] == 'volume':
            key = item['source']
            name = model['volumes'][key]['name']
            volumes[key] = dict(name=name, external=True)
            paths[target] = name
        else:
            require(item['type'] == 'bind' and item['source'].startswith('/') and
                    target.startswith('/opt/') and not Path(item['source']).is_socket(),
                    message('Only additional /opt lab binds supported', 'Seuls les montages de test supplémentaires sous /opt sont acceptés'))
            paths[target] = item['source']
    data = {m['target'] for m in service['volumes'] if m['type']=='volume'}
    require({'/var/lib/mysql','/var/azuracast/stations'} <= data and
            all(t.startswith('/var/') for t in data), message('Require persistent named data volumes', 'Des volumes de données nommés et persistants sont requis'))
    require(paths == mounts(info), message('Compose and running volumes differ', 'Les volumes actifs diffèrent de ceux de Compose'))
    return service, volumes, files


def mounts(info):
    return {m['Destination']: m.get('Name') or m['Source'] for m in info['Mounts']}


def exclusive(info, allowed):
    for m in info['Mounts']:
        if m['Type'] == 'volume':
            ids = docker('ps','-q','--no-trunc','--filter','volume='+m['Name']).splitlines()
            require(set(ids) <= set(allowed), message('Another container is using these volumes', 'Un autre conteneur utilise ces volumes'))


def build(folder, info, spec, host):
    print(message('Building offline…', 'Compilation hors réseau…'), flush=True)
    kit = folder/'kit'
    kit.mkdir()
    # Only public build inputs are exposed to the compiler, never the station backup.
    src = folder/'sources'
    for name in ('dsp_core','plugins','sillon','plugin','tools'):
        shutil.copytree(ROOT/name, src/name)
    script = ('set -eu; command -v g++ >/dev/null; test -r /usr/include/ladspa.h; '
              'kit=$(bash tools/build-linux.sh "$@"); cp -a "$kit/." /out/; '
              'cd /out; sha256sum --quiet -c SHA256SUMS')
    docker('run','--pull=never','--network','none','--cpus=2','--memory=2g',
           '--user', f'{os.getuid()}:{os.getgid()}', '--entrypoint','bash',
           '-v',f'{src}:/src','-v',f'{kit}:/out','-w','/src',info['Image'],
           '-ec',script,'build',spec['slug'],host,spec['owner'],spec['mount'])
    require((kit/'processor.liq').read_text().strip() == '# RDU Audio Lite - managed', message('Unexpected kit', 'Contenu du kit inattendu'))
    verify_kit(folder)


def verify_kit(folder):
    sp.run(['sha256sum','--quiet','-c','SHA256SUMS'],cwd=folder/'kit',check=True)


def backup(folder, info, files):
    print(message('Backing up stopped volumes…', 'Sauvegarde à froid des volumes…'), flush=True)
    for i, path in enumerate(files):
        shutil.copyfile(path, folder/f'compose-{i}.bak')
    targets = [m['Destination'].lstrip('/') for m in info['Mounts'] if m['Type']=='volume']
    archive = folder/'volumes.tar.gz'
    with archive.open('xb') as f:
        docker('run','--pull=never','--network','none','--cpus=1','--memory=1g',
               '--volumes-from',info['Id']+':ro','--entrypoint','tar',info['Image'],
               '-czf','-','-C','/','--',*targets,timeout=1800,out=f)
    sp.run(['tar','tzf',archive],stdout=sp.DEVNULL,check=True)
    (folder/'SHA256SUMS').write_text(''.join(f'{sha(p)}  {p.name}\n' for p in
        [archive, *folder.glob('compose-*.bak'),folder/'private.json']))
    sp.run(['sha256sum','--quiet','-c','SHA256SUMS'],cwd=folder,check=True)


def prepare(folder, info, service, volumes):
    name = 'rdu-audio-'+secrets.token_hex(6)
    service['container_name'] = name
    # Freeze the resolved service, escaping literal dollars on the second Compose pass.
    for source, target in [('plugin',PLUGIN),('rdubeta.so',SO)]:
        service['volumes'].append(dict(type='bind',source=str(folder/'kit'/source),
                                       target=target,read_only=True))
    config = folder/'private.json'
    config.write_text(json.dumps(dict(services={'web': service},volumes=volumes)).replace('$','$$'))
    docker('compose','-p',name,'-f',config,'create','--no-build','web')
    if info['HostConfig']['NanoCpus']:
        docker('update','--cpus',info['HostConfig']['NanoCpus']/1e9,name)
    new = inspect(name)
    isolation(new)
    require(not new['State']['Running'] and new['Image'] == info['Image'] and
            mounts(new) == {**mounts(info), PLUGIN:str(folder/'kit/plugin'), SO:str(folder/'kit/rdubeta.so')}
            and all(not m['RW'] for m in new['Mounts'] if m['Destination'] in (PLUGIN,SO)),
            message('Unexpected candidate mounts or image', 'Montages ou image inattendus pour le conteneur de test'))
    for key in ('Env','Cmd','Entrypoint','User','Hostname'):
        a,b = (i['Config'][key] for i in (info,new))
        if key == 'Env':
            a,b = sorted(a),sorted(b)
        if key == 'Hostname' and 'hostname' not in service:
            continue
        require(a == b, message('Compose drift: ', 'Écart de configuration Compose pour ')+key)
    for key in ('Memory','NanoCpus','PidsLimit','PortBindings','NetworkMode'):
        require(info['HostConfig'][key] == new['HostConfig'][key], message('Resource or port drift: ', 'Écart de ressources ou de ports pour ')+key)
    return new['Id']

def validate(cid, state, active):
    wait_ready(cid)
    spec = station(cid)
    native = spec.get('native')
    require(type(native) is bool, message('Cannot verify AutoDJ processing', 'Traitement AutoDJ indéterminé'))
    if native and active and spec['on']:
        print(message('RDU Audio OFF. AutoDJ processing is enabled.', 'RDU Audio OFF. Le traitement AutoDJ est activé.'))
    expected = state['installed'] if active else state['original']['hash']
    require(all(spec[k]==state['original'][k] for k in ('owner','slug','mount')), message('Station binding changed', 'Les paramètres d’identification de la station ont changé'))
    require(spec['on'] == active and spec['hash'] == expected, message(
        'Station graph changed. Restore the initial AutoDJ settings before checking or rolling back.',
        'Chaîne modifiée. Rétablissez les réglages AutoDJ initiaux avant le contrôle ou le retour.'))
    root = '/var/azuracast/stations/'+spec['slug']+'/config'
    docker('exec','-u','azuracast',cid,'liquidsoap','--check',root+'/liquidsoap.liq')
    if active:
        verify_kit(Path(state['folder']))
    if active and not native:
        docker('exec','-u','azuracast',cid,'python3','-c',
               'import socket,sys; s=socket.socket(socket.AF_UNIX,socket.SOCK_SEQPACKET); '
               's.settimeout(4); s.connect(sys.argv[1])',root+'/.rdu-beta/control.sock')
    label = 'RDU Audio OFF' if native else 'RDU Audio'
    print('OK · station 1 ·',spec['slug'],spec['mount'],'·', label if active else message('original configuration', 'configuration initiale'))


def stop(cid):
    docker('stop','-t','60',cid)
    require(inspect(cid)['State']['ExitCode'] == 0, message('Unclean shutdown', 'Arrêt anormal du conteneur'))


def save(path, state):
    tmp = path.with_suffix('.tmp')
    with tmp.open('w') as stream:
        json.dump(state,stream)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(tmp,path)
    directory = os.open(path.parent,os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def recovery_snapshot(cid, original):
    # PHP CLI and the database are sufficient. AutoDJ may be the failed service.
    for attempt in range(30):
        try:
            current = station(cid,'recover')
            break
        except RuntimeError as err:
            if attempt == 29 or str(err) in STATION_ERRORS or str(err) in STATION_ERRORS.values():
                raise
            time.sleep(1)
    require(all(current[k] == original[k] for k in ('owner','slug','mount','native')),
            message('Station binding changed', 'Les paramètres de la station ont changé'))
    return current


def restore(path, state):
    base, cid = state['base'], state['candidate']
    info = inspect(base)
    new = inspect(cid)
    exclusive(info,[base,cid])
    if state['phase'] in ('attaching','active') and not new['State']['Running']:
        # A lost attach reply is ambiguous. Never boot the unmodified service
        # on shared volumes until we have checked and detached the candidate.
        require(not info['State']['Running'] and state.get('installed'),
                message('Unexpected service state', 'État inattendu des services'))
        verify_kit(Path(state['folder']))
        exclusive(info,[])
        docker('start',cid)
        new = inspect(cid)
        require(new['State']['Running'], message('Candidate unavailable', 'Copie de test indisponible'))
    if new['State']['Running']:
        require(not info['State']['Running'], message('Both containers running, manual review required', 'Les deux conteneurs fonctionnent simultanément. Vérification manuelle requise'))
        current = recovery_snapshot(cid,state['original'])
        if current['on']:
            require(current['hash'] == state.get('installed'), message('Drift, rollback refused', 'Configuration modifiée. Retour à l’origine refusé'))
            station(cid,'detach',current['hash'],state['original'])
        restored = recovery_snapshot(cid,state['original'])
        require(not restored['on'] and restored['hash'] == state['original']['hash'], message('Rollback graph mismatch', 'La chaîne restaurée diffère de la chaîne d’origine'))
        state['phase']='detached'
        save(path,state)
        stop(cid)
    elif state.get('installed') and not info['State']['Running'] and state['phase'] != 'detached':
        raise RuntimeError(message('Start the test candidate before rollback', 'Démarrez le conteneur de test avant de revenir à l’origine'))
    exclusive(info,[base])
    if not inspect(base)['State']['Running']:
        docker('start',base)
    validate(base,state,False)
    state['phase']='restored'
    save(path,state)
    print(message('Rollback complete. Volumes, backup and settings retained.', 'Retour terminé. Volumes, sauvegarde et réglages conservés.'))


def language():
    args = sys.argv[1:]
    locale = (os.getenv('RDU_LANG') or os.getenv('LC_ALL') or
              os.getenv('LC_MESSAGES') or os.getenv('LANG', ''))
    for i, arg in enumerate(args):
        if arg == '--':
            break
        if arg == '--lang' and i+1 < len(args):
            locale = args[i+1]
        elif arg.startswith('--lang='):
            locale = arg[7:]
    return 'fr' if locale.lower().startswith('fr') else 'en'


def message(en, fr):
    return fr if language() == 'fr' else en


def choose_container():
    rows = docker('ps', '-a', '--filter', 'label=com.docker.compose.service=web',
                  '--format', '{{.Names}}\t{{.Image}}').splitlines()
    choices = []
    for row in rows:
        name, _, image = row.partition('\t')
        if (image.startswith('ghcr.io/azuracast/azuracast:') and
                not re.fullmatch(r'rdu-audio-[0-9a-f]{12}', name)):
            choices.append((name, image.split(':')[-1]))
    require(choices, message('No original AzuraCast web container found. See GUIDE.en.md.',
                             'Aucun conteneur web AzuraCast d’origine trouvé. Voir GUIDE.md.'))
    for i, (name, tag) in enumerate(choices, 1):
        print(f'  {i}. {name}  ·  AzuraCast {tag}')
    if len(choices) == 1:
        return choices[0][0]
    number = input(message('Original test container number > ', 'Numéro du conteneur de test original > ')).strip()
    require(number in {str(i) for i in range(1, len(choices)+1)}, message('Invalid selection', 'Sélection invalide'))
    return choices[int(number)-1][0]


def confirm(args, spec, host):
    if not args.guided:
        require(args.yes, message('Confirm interruption with --yes', 'Confirmez l’interruption avec --yes'))
        return
    action = message(args.action, 'Installation' if args.action == 'install' else 'Retour à l’origine')
    print(f"\n{action} · {args.container} · station 1 ({spec['slug']}) · https://{host}")
    if args.action == 'install':
        print(message('Cold backup, then switch to RDU on the same volumes. Keep the original stopped.',
                      'Sauvegarde à froid puis bascule sur les mêmes volumes. Garder l’original arrêté.'))
        if spec['settings'] and not spec['native']:
            print(message('Saved processing may resume.', 'Le traitement mémorisé peut reprendre.'))
    else:
        print(message('Return to the original container. Settings and backups are kept.',
                      'Retour au conteneur d’origine. Réglages et sauvegardes conservés.'))
    print(message('This interrupts the private test station. Never use on air.',
                  'Coupure de la station de test privée. Ne jamais utiliser à l’antenne.'))
    answer = input(message('Type the container name to proceed, Enter to cancel > ',
                           'Recopier le nom du conteneur pour continuer, Entrée pour annuler > '))
    require(answer == args.container, message('Cancelled', 'Annulé'))


def lock_state(root, stack):
    require(not root.is_symlink() and root.stat().st_uid == os.getuid() and
            root.stat().st_mode & 0o077 == 0, message('Unsafe state directory', 'Répertoire d’état non sécurisé'))
    lock = stack.enter_context((root/'lock').open('a'))
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    return lock


class AssistantParser(argparse.ArgumentParser):
    def format_help(self):
        return message(
            f"""RDU Audio Lite · Private offline test station only
Usage: {self.prog} [--lang en|fr] [check|install|rollback] [container] [--host HOST]

  check     Check the private station without installing (default)
  install   Back up the volumes and switch to RDU
  rollback  Return to the original service
  container  Exact name of the original Compose web container
  --host     Private HTTPS host, without scheme or path
  --lang     Set the language for this run (otherwise RDU_LANG or locale)
  -h, --help Show this help and exit

Install and rollback interrupt the station. Never use on air.
""",
            f"""RDU Audio Lite · Station de test privée hors antenne uniquement
Utilisation de {self.prog} [--lang fr|en] [check|install|rollback] [conteneur] [--host HÔTE]

  check     Vérifier la station privée sans installer (par défaut)
  install   Sauvegarder les volumes et passer à RDU
  rollback  Revenir au service d’origine
  conteneur  Nom exact du conteneur web Compose d’origine
  --host     Hôte HTTPS privé, sans protocole ni chemin
  --lang     Langue de cette exécution (sinon RDU_LANG ou langue du système)
  -h, --help Afficher cette aide et quitter

L’installation et le retour à l’origine interrompent la station. Gardez-la hors antenne.
""")

    def error(self, detail):
        self.print_help(sys.stderr)
        self.exit(2, message('Invalid arguments. Check the command and use --lang en or --lang fr.',
                             'Arguments invalides. Vérifiez la commande et utilisez --lang fr ou --lang en.')+'\n')


def main():
    parser = AssistantParser(prog='rdu.sh' if '--guided' in sys.argv else 'install.py',
                             allow_abbrev=False)
    parser.add_argument('--lang', choices=('fr', 'en'))
    parser.add_argument('--guided', action='store_true', help=argparse.SUPPRESS)
    parser.add_argument('action', choices=['check', 'install', 'rollback'], nargs='?', default='check')
    parser.add_argument('container', nargs='?')
    parser.add_argument('--host')
    parser.add_argument('--yes', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_intermixed_args()
    require(not (args.guided and args.yes), message('Interactive confirmation required', 'Confirmation interactive requise'))
    if args.guided:
        print('RDU Audio · AzuraCast ·', message('Private test only', 'Test privé uniquement'))
        require(sys.stdin.isatty(), message('Run in an interactive terminal', 'Exécutez cette commande dans un terminal interactif'))
    require(sys.platform=='linux' and not os.getenv('DOCKER_HOST'), message('Require local Linux Docker socket', 'Un socket Docker local sous Linux est requis'))
    require(sys.version_info >= (3, 10), message('Python 3.10+ required', 'Python 3.10 ou supérieur requis'))
    for tool in ('docker', 'tar', 'sha256sum'):
        require(shutil.which(tool), message('Missing command: ', 'Commande manquante — ')+tool)
    require(docker('context','inspect','--format','{{.Endpoints.docker.Host}}').startswith('unix://'),
            message('Require local Linux Docker socket', 'Un socket Docker local sous Linux est requis'))
    os.umask(0o077)
    if args.guided and not args.container:
        args.container = choose_container()
    require(args.container and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*',args.container), message('Invalid name', 'Nom de conteneur invalide'))
    print('AzuraCast ·', args.container)
    with ExitStack() as stack:
        run(args, stack)


def run(args, stack):
    info = inspect(args.container)
    require(info['Name']=='/'+args.container, message('Use the exact original container name', 'Indiquez le nom exact du conteneur d’origine'))
    isolation(info)
    base = info['Id']
    parent = Path(info['Config']['Labels']['com.docker.compose.project.working_dir'])
    require(parent.is_absolute() and parent.resolve()==parent and os.access(parent,os.W_OK), message('Local Compose directory required', 'Répertoire Compose local accessible en écriture requis'))
    require(not set(parent.parts).intersection({'.git'}), message('Unsafe Compose directory', 'Répertoire Compose non sécurisé'))
    root = parent/('.rdu-audio-'+base[:12])
    path = root/'state.json'
    lock = lock_state(root, stack) if root.exists() else None
    prev = json.loads(path.read_text()) if lock and path.exists() else None
    if prev:
        require(prev['base']==base, message('Wrong state file', 'Le fichier d’état ne correspond pas au conteneur'))
        require(prev.get('installer') == 12 and 'native' in prev['original'], message(
            'Previous Lite installation detected. Use its original launcher for rollback and a fresh test instance for this version.',
            'Ancienne installation Lite détectée. Utilisez son lanceur pour le retour et une instance vierge pour cette version.'))
    if prev and prev['phase'] != 'restored':
        print(message('Private directory', 'Dossier privé'),prev['folder'])
        new = inspect(prev['candidate'])
        isolation(new)
        expected = {**mounts(info), PLUGIN:prev['folder']+'/kit/plugin', SO:prev['folder']+'/kit/rdubeta.so'}
        require(mounts(new) == expected and new['Image'] == info['Image'] and
                all(not m['RW'] for m in new['Mounts'] if m['Destination'] in (PLUGIN,SO)),
                message('Candidate mounts changed', 'Les montages du conteneur de test ont changé'))
        if args.action=='rollback':
            confirm(args, prev['original'], prev['host'])
            return restore(path,prev)
        require(prev['phase']=='active', message('Installation interrupted. Review and use rollback', 'Installation interrompue. Vérifiez l’état avant d’utiliser rollback'))
        require(not args.host or args.host==prev['host'], message('Host changed, rollback first', 'Hôte modifié. Revenez d’abord à la configuration d’origine avec rollback'))
        require(not info['State']['Running'] and inspect(prev['candidate'])['State']['Running'],
                message('Unexpected service state', 'État inattendu des services'))
        exclusive(info,[prev['candidate']])
        validate(prev['candidate'],prev,True)
        print(message('Already installed. No restart.', 'Déjà installé. Aucun redémarrage.'))
        return
    require(info['State']['Running'], message('Original test instance must be running', 'L’instance de test d’origine doit être en marche'))
    exclusive(info,[base])
    service, volumes, files = plan(info)
    spec = station(base)
    require(not spec['on'] and (not spec['settings'] or (prev and spec['hash']==prev['original']['hash'])), message('Unknown existing installation', 'Installation existante non reconnue'))
    entries = docker('exec',base,'ls','-A1','/var/azuracast/www/plugins').splitlines()
    require(set(entries) <= {'.gitkeep'}, message('Other extensions present', 'D’autres extensions sont déjà installées'))
    plugins = docker('exec','-e','LADSPA_PATH=/usr/lib/ladspa',base,'listplugins')
    require('5391458/' not in plugins and '/rdubeta)' not in plugins, message('LADSPA collision', 'Conflit d’identifiant LADSPA'))
    validate(base,{'original':spec},False)
    print(message('Super administrator', 'Super administrateur'),spec['owner'],'· image',info['Image'][:19])
    if spec['native']:
        print(message('AutoDJ processing is enabled. RDU Audio will stay OFF. Your settings will be preserved.',
                      'Le traitement AutoDJ est actif. RDU Audio restera OFF. Vos réglages seront conservés.'))
    if args.action != 'install':
        print(message('Original configuration active.', 'Configuration d’origine active.'))
        return
    require(not any((d/'.git').exists() for d in (parent, *parent.parents)),
            message('Use a private Compose directory outside Git', 'Utilisez un répertoire Compose privé hors de tout dépôt Git'))
    if args.guided and not args.host:
        value = input(message('Private HTTPS host > ', 'Hôte HTTPS privé > ')).strip().lower()
        args.host = value.removeprefix('https://').removesuffix('/')
    require(args.host and re.fullmatch(r'[a-z0-9][a-z0-9.-]*(?::[0-9]{1,5})?',args.host),
            message('Set --host to the private HTTPS hostname', 'Indiquez le nom d’hôte HTTPS privé avec --host'))
    name, _, port = args.host.partition(':')
    require(len(name) <= 253 and all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', label)
            for label in name.split('.')) and (not port or 1 <= int(port) <= 65535), message('Invalid HTTPS host', 'Hôte HTTPS invalide'))
    if spec['settings']:
        require(args.host==prev['host'], message('Settings bound to another host', 'Ces réglages sont associés à un autre hôte'))
    confirm(args, spec, args.host)
    if lock is None:
        root.mkdir(mode=0o700)
        lock = lock_state(root, stack)
    folder = root/secrets.token_hex(6)
    folder.mkdir()
    print(message('Private directory', 'Dossier privé'),folder,flush=True)
    build(folder,info,spec,args.host)
    candidate = prepare(folder,info,service,volumes)
    state = dict(base=base,candidate=candidate,folder=str(folder),host=args.host,
                 phase='prepared',original=spec,installer=12)
    require(station(base)==spec,message('Station changed during build', 'La station a changé pendant la compilation'))
    exclusive(info,[base])
    save(path,state)
    try:
        stop(base)
        exclusive(info,[])
        backup(folder,info,files)
        exclusive(info,[])
        docker('start',candidate)
        wait_ready(candidate)
        docker('exec','-u','azuracast',candidate,'liquidsoap','-h','ladspa.rdubeta')
        target=station(candidate,'plan',spec['hash'],spec)['hash']
        require(re.fullmatch(r'[0-9a-f]{64}',target) and target != spec['hash'],
                message('Invalid installation plan', 'Plan d’installation invalide'))
        state.update(phase='attaching',installed=target)
        save(path,state)
        result=station(candidate,'attach',spec['hash'],spec,target)
        require(result['hash']==target,message('Unexpected graph', 'Chaîne inattendue'))
        docker('exec',candidate,'supervisorctl','restart',PROGRAMS[0])
        validate(candidate,state,True)
        state['phase']='active'
        save(path,state)
        label = 'RDU Audio OFF' if spec['native'] else message('Active', 'Actif')
        print(label,inspect(candidate)['Name'][1:],'· https://'+args.host+'/station/1?rdu=rack')
    except (Exception, KeyboardInterrupt):
        print(message('Operation failed. Checking recovery of the original configuration.', 'Échec. Vérification du retour à la configuration initiale.'),file=sys.stderr)
        restore(path,state)
        raise


if __name__ == '__main__':
    try:
        main()
    except (Exception, KeyboardInterrupt) as e:
        if isinstance(e, RuntimeError):
            reason = str(e)
        elif isinstance(e, (KeyboardInterrupt, EOFError)):
            reason = message('Interrupted', 'Interruption de la commande')
        elif isinstance(e, sp.TimeoutExpired):
            reason = message('Command timed out', 'Délai de commande dépassé')
        elif isinstance(e, BlockingIOError):
            reason = message('State directory locked', 'Répertoire d’état verrouillé')
        elif isinstance(e, sp.CalledProcessError):
            reason = message('Backup or checksum verification failed', 'Échec du contrôle de la sauvegarde ou de son empreinte')
        else:
            reason = message('Operation failed', 'Échec de l’opération') + ' (' + type(e).__name__ + ')'
        print('RDU:', reason, file=sys.stderr)
        sys.exit(1)
