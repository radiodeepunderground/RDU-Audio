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


def docker(*args, data=None, timeout=120, out=sp.PIPE):
    p = sp.run(['docker', *map(str, args)], input=data, stdout=out, stderr=sp.PIPE, timeout=timeout)
    if p.returncode:
        # Never echo Compose output, environment, passwords or station graphs.
        reason = re.search(rb'^RDU: ([a-zA-Z0-9 ,.#/()-]+)$', p.stderr, re.M)
        raise RuntimeError(reason[1].decode() if reason else f'Docker {args[0]} failed ({p.returncode})')
    return (p.stdout or b'').decode().strip()


def inspect(name):
    return json.loads(docker('container', 'inspect', name))[0]


def sha(path):
    with path.open('rb') as f:
        h = hashlib.sha256()
        for block in iter(lambda: f.read(1048576), b''):
            h.update(block)
    return h.hexdigest()


def station(container, mode='inspect', expected='', original=None):
    original = original or {}
    return json.loads(docker('exec', '-i', '-u', 'azuracast',
        '-e', 'RDU_MODE='+mode, '-e', 'RDU_EXPECT='+expected,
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
    raise RuntimeError('PHP, AutoDJ or Icecast unavailable')


def isolation(info):
    host = info['HostConfig']
    require(not host['Privileged'] and host['RestartPolicy']['Name'] in ('no', ''),
            'Require unprivileged private lab with restart disabled')
    ports = host.get('PortBindings') or {}
    network = host['NetworkMode']
    require((network == 'none' and not ports) or
            (network == 'bridge' and ports and all(v and all(b['HostIp'] in ('127.0.0.1', '::1')
                for b in v) for v in ports.values())), 'Require network none or bridge with loopback only')
    require(not host.get('PublishAllPorts') and not host.get('VolumesFrom'), 'Unsafe port or volume inheritance')


def plan(info):
    isolation(info)
    labels = info['Config']['Labels']
    project = labels['com.docker.compose.project']
    files = [Path(p) for p in labels['com.docker.compose.project.config_files'].split(',')]
    require(all(p.is_absolute() and p.is_file() for p in files), 'Local Compose files required')
    model = json.loads(docker('compose', '-p', project, *[x for f in files for x in ('-f', f)],
                              'config', '--format', 'json'))
    require(list(model['services']) == ['web'], 'Require a dedicated web-only Compose project')
    service = model['services']['web']
    require(not set(service).intersection({'build','depends_on','volumes_from','extends','devices',
        'secrets','configs','links','privileged','deploy','profiles'}),
        'Unsupported service options')
    require(service.get('network_mode') == info['HostConfig']['NetworkMode'] and
            service.get('restart', 'no') == 'no', 'Compose network or restart drift')
    require(service.get('image','').startswith('ghcr.io/azuracast/azuracast:') and
            docker('image','inspect','-f','{{.Id}}',service['image']) == info['Image'],
            'Require original local AzuraCast image, no tag drift')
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
                    'Only additional /opt lab binds supported')
            paths[target] = item['source']
    data = {m['target'] for m in service['volumes'] if m['type']=='volume'}
    require({'/var/lib/mysql','/var/azuracast/stations'} <= data and
            all(t.startswith('/var/') for t in data), 'Require persistent named data volumes')
    require(paths == mounts(info), 'Compose and running volumes differ')
    return service, volumes, files


def mounts(info):
    return {m['Destination']: m.get('Name') or m['Source'] for m in info['Mounts']}


def exclusive(info, allowed):
    for m in info['Mounts']:
        if m['Type'] == 'volume':
            ids = docker('ps','-q','--no-trunc','--filter','volume='+m['Name']).splitlines()
            require(set(ids) <= set(allowed), 'Another container is using these volumes')


def build(folder, info, spec, host):
    print('Compilation hors réseau…', flush=True)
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
    require((kit/'processor.liq').read_text().strip() == 'radio = ladspa.rdubeta(radio)', 'Unexpected kit')
    verify_kit(folder)


def verify_kit(folder):
    sp.run(['sha256sum','--quiet','-c','SHA256SUMS'],cwd=folder/'kit',check=True)


def backup(folder, info, files):
    print('Sauvegarde à froid des volumes…', flush=True)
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
            'Unexpected candidate mounts or image')
    for key in ('Env','Cmd','Entrypoint','User','Hostname'):
        a,b = (i['Config'][key] for i in (info,new))
        if key == 'Env':
            a,b = sorted(a),sorted(b)
        if key == 'Hostname' and 'hostname' not in service:
            continue
        require(a == b, 'Compose drift: '+key)
    for key in ('Memory','NanoCpus','PidsLimit','PortBindings','NetworkMode'):
        require(info['HostConfig'][key] == new['HostConfig'][key], 'Resource or port drift: '+key)
    return new['Id']

def validate(cid, state, active):
    wait_ready(cid)
    spec = station(cid)
    expected = state['installed'] if active else state['original']['hash']
    require(all(spec[k]==state['original'][k] for k in ('owner','slug','mount')), 'Station binding changed')
    require(spec['on'] == active and spec['hash'] == expected, 'Unexpected station graph')
    root = '/var/azuracast/stations/'+spec['slug']+'/config'
    docker('exec','-u','azuracast',cid,'liquidsoap','--check',root+'/liquidsoap.liq')
    if active:
        verify_kit(Path(state['folder']))
        docker('exec','-u','azuracast',cid,'python3','-c',
               'import socket,sys; s=socket.socket(socket.AF_UNIX,socket.SOCK_SEQPACKET); '
               's.settimeout(4); s.connect(sys.argv[1])',root+'/.rdu-beta/control.sock')
    print('OK · station 1 ·',spec['slug'],spec['mount'],'·', 'RDU Audio' if active else 'configuration initiale')


def stop(cid):
    docker('stop','-t','60',cid)
    require(inspect(cid)['State']['ExitCode'] == 0, 'Unclean shutdown')


def save(path, state):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(state))
    os.replace(tmp,path)


def restore(path, state):
    base, cid = state['base'], state['candidate']
    info = inspect(base)
    new = inspect(cid)
    exclusive(info,[base,cid])
    if new['State']['Running']:
        require(not info['State']['Running'], 'Both containers running, manual review required')
        wait_ready(cid)
        current = station(cid)
        if current['on']:
            require(current['hash'] == state.get('installed'), 'Drift, rollback refused')
            station(cid,'detach',current['hash'],state['original'])
        require(station(cid)['hash'] == state['original']['hash'], 'Rollback graph mismatch')
        state['phase']='detached'
        save(path,state)
        stop(cid)
    elif state.get('installed') and not info['State']['Running'] and state['phase'] != 'detached':
        raise RuntimeError('Start the test candidate before rollback')
    exclusive(info,[base])
    if not inspect(base)['State']['Running']:
        docker('start',base)
    validate(base,state,False)
    state['phase']='restored'
    save(path,state)
    print('Retour terminé. Volumes, sauvegarde et réglages conservés.')


def message(en, fr):
    locale = os.getenv('LC_ALL') or os.getenv('LC_MESSAGES') or os.getenv('LANG', '')
    return fr if locale.lower().startswith('fr') else en


def choose_container():
    rows = docker('ps', '-a', '--filter', 'label=com.docker.compose.service=web',
                  '--format', '{{.Names}}\t{{.Image}}').splitlines()
    choices = []
    for row in rows:
        name, _, image = row.partition('\t')
        if (image.startswith('ghcr.io/azuracast/azuracast:') and
                not re.fullmatch(r'rdu-audio-[0-9a-f]{12}', name)):
            choices.append((name, image.split(':')[-1]))
    require(choices, message('No original AzuraCast web container found. See GUIDE.md.',
                             'Aucun conteneur web AzuraCast d’origine trouvé. Voir GUIDE.md.'))
    for i, (name, tag) in enumerate(choices, 1):
        print(f'  {i}. {name}  ·  AzuraCast {tag}')
    if len(choices) == 1:
        return choices[0][0]
    number = input(message('Original test container number > ', 'Numéro du conteneur de test original > ')).strip()
    require(number in {str(i) for i in range(1, len(choices)+1)}, 'Invalid selection')
    return choices[int(number)-1][0]


def confirm(args, spec, host):
    if not args.guided:
        require(args.yes, 'Confirm interruption with --yes')
        return
    print(f"\n{args.action} · {args.container} · station 1 ({spec['slug']}) · https://{host}")
    if args.action == 'install':
        print(message('Cold backup, then switch to RDU on the same volumes. Keep the original stopped.',
                      'Sauvegarde à froid puis bascule sur les mêmes volumes. Garder l’original arrêté.'))
        if spec['settings']:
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
            root.stat().st_mode & 0o077 == 0, 'Unsafe state directory')
    lock = stack.enter_context((root/'lock').open('a'))
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    return lock


def main():
    parser = argparse.ArgumentParser(prog='rdu.sh' if '--guided' in sys.argv else 'install.py',
                                     description=__doc__)
    parser.add_argument('--guided', action='store_true', help=argparse.SUPPRESS)
    parser.add_argument('action', choices=['check', 'install', 'rollback'], nargs='?', default='check')
    parser.add_argument('container', nargs='?', help='Original private Compose web container name')
    parser.add_argument('--host', help='Exact HTTPS host, without scheme or path')
    parser.add_argument('--yes', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    require(not (args.guided and args.yes), 'Interactive confirmation required')
    if args.guided:
        print('RDU Audio · AzuraCast ·', message('Private test only', 'Test privé uniquement'))
        require(sys.stdin.isatty(), 'Run in an interactive terminal')
    require(sys.platform=='linux' and not os.getenv('DOCKER_HOST'), 'Require local Linux Docker socket')
    require(sys.version_info >= (3, 10), 'Python 3.10+ required')
    for tool in ('docker', 'tar', 'sha256sum'):
        require(shutil.which(tool), 'Missing command: '+tool)
    require(docker('context','inspect','--format','{{.Endpoints.docker.Host}}').startswith('unix://'),
            'Require local Linux Docker socket')
    os.umask(0o077)
    if args.guided and not args.container:
        args.container = choose_container()
    require(args.container and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*',args.container), 'Invalid name')
    print('AzuraCast ·', args.container)
    with ExitStack() as stack:
        run(args, stack)


def run(args, stack):
    info = inspect(args.container)
    require(info['Name']=='/'+args.container, 'Use the exact original container name')
    isolation(info)
    base = info['Id']
    parent = Path(info['Config']['Labels']['com.docker.compose.project.working_dir'])
    require(parent.is_absolute() and parent.resolve()==parent and os.access(parent,os.W_OK), 'Local Compose directory required')
    require(not set(parent.parts).intersection({'.git'}), 'Unsafe Compose directory')
    root = parent/('.rdu-audio-'+base[:12])
    path = root/'state.json'
    lock = lock_state(root, stack) if root.exists() else None
    prev = json.loads(path.read_text()) if lock and path.exists() else None
    if prev:
        require(prev['base']==base, 'Wrong state file')
    if prev and prev['phase'] != 'restored':
        print('Dossier privé',prev['folder'])
        new = inspect(prev['candidate'])
        isolation(new)
        expected = {**mounts(info), PLUGIN:prev['folder']+'/kit/plugin', SO:prev['folder']+'/kit/rdubeta.so'}
        require(mounts(new) == expected and new['Image'] == info['Image'] and
                all(not m['RW'] for m in new['Mounts'] if m['Destination'] in (PLUGIN,SO)),
                'Candidate mounts changed')
        if args.action=='rollback':
            confirm(args, prev['original'], prev['host'])
            return restore(path,prev)
        require(prev['phase']=='active', 'Installation interrupted. Review and use rollback')
        require(not args.host or args.host==prev['host'], 'Host changed, rollback first')
        require(not info['State']['Running'] and inspect(prev['candidate'])['State']['Running'],
                'Unexpected service state')
        exclusive(info,[prev['candidate']])
        validate(prev['candidate'],prev,True)
        print('Déjà installé. Aucun redémarrage.')
        return
    require(info['State']['Running'], 'Original test instance must be running')
    exclusive(info,[base])
    service, volumes, files = plan(info)
    spec = station(base)
    require(not spec['on'] and (not spec['settings'] or (prev and spec['hash']==prev['original']['hash'])), 'Unknown existing installation')
    entries = docker('exec',base,'ls','-A1','/var/azuracast/www/plugins').splitlines()
    require(set(entries) <= {'.gitkeep'}, 'Other extensions present')
    plugins = docker('exec','-e','LADSPA_PATH=/usr/lib/ladspa',base,'listplugins')
    require('5391458/' not in plugins and '/rdubeta)' not in plugins, 'LADSPA collision')
    validate(base,{'original':spec},False)
    print('Super administrateur',spec['owner'],'· image',info['Image'][:19])
    if args.action != 'install':
        print(message('Original configuration active.', 'Configuration d’origine active.'))
        return
    require(not any((d/'.git').exists() for d in (parent, *parent.parents)),
            'Use a private Compose directory outside Git')
    if args.guided and not args.host:
        value = input(message('Private HTTPS host > ', 'Hôte HTTPS privé > ')).strip().lower()
        args.host = value.removeprefix('https://').removesuffix('/')
    require(args.host and re.fullmatch(r'[a-z0-9][a-z0-9.-]*(?::[0-9]{1,5})?',args.host),
            'Set --host to the private HTTPS hostname')
    name, _, port = args.host.partition(':')
    require(len(name) <= 253 and all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', label)
            for label in name.split('.')) and (not port or 1 <= int(port) <= 65535), 'Invalid HTTPS host')
    if spec['settings']:
        require(args.host==prev['host'], 'Settings bound to another host')
    confirm(args, spec, args.host)
    if lock is None:
        root.mkdir(mode=0o700)
        lock = lock_state(root, stack)
    folder = root/secrets.token_hex(6)
    folder.mkdir()
    print('Dossier privé',folder,flush=True)
    build(folder,info,spec,args.host)
    candidate = prepare(folder,info,service,volumes)
    state = dict(base=base,candidate=candidate,folder=str(folder),host=args.host,
                 phase='prepared',original=spec)
    require(station(base)==spec,'Station changed during build')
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
        state['installed']=station(candidate,'attach',spec['hash'],spec)['hash']
        save(path,state)
        docker('exec',candidate,'supervisorctl','restart',PROGRAMS[0])
        validate(candidate,state,True)
        state['phase']='active'
        save(path,state)
        print('Actif',inspect(candidate)['Name'][1:],'· https://'+args.host+'/station/1?rdu=rack')
    except (Exception, KeyboardInterrupt):
        print('Échec. Vérification du retour à la configuration initiale.',file=sys.stderr)
        restore(path,state)
        raise


if __name__ == '__main__':
    try:
        main()
    except (Exception, KeyboardInterrupt) as e:
        print('RDU:',str(e) if isinstance(e,RuntimeError) else type(e).__name__,file=sys.stderr)
        sys.exit(1)
