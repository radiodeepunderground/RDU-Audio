# Offline terminal and download checks. No system Docker or network access.
from pathlib import Path
import tempfile, os, sys, pty, subprocess, shutil

work=Path(__file__).resolve().parents[1]
script=work/'install.sh'
dist=work/'dist'
url='https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/dist/rdu.sh'
cmd=next(line for line in (work/'README.fr.md').read_text().splitlines() if line.startswith('(rdu='))
english=next(line for line in (work/'README.md').read_text().splitlines() if line.startswith('(rdu='))
if sys.version_info < (3,10):
    sys.exit('Python 3.10+ required')
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp).resolve()
    tools=root/'bin'
    tools.mkdir()
    def mock(name,code):
        p=tools/name
        p.write_text(code)
        p.chmod(0o700)
    for name in ['bash','tar','sha256sum']:
        (tools/name).symlink_to(shutil.which(name))
    mock('uname','#!/bin/bash\necho Linux\n')
    mock('python3','''#!/bin/bash
if [[ $2 = -c && "$3" = *RDU-SOURCE-ZIP* ]]; then
    exec "$PY" -I -c "import sys; sys.platform='linux'; $3" "${@:4}"
fi
exec "$PY" "$@"
''')
    mock('curl','''#!/bin/bash
echo "$*" >> "$LOG"
case "${!#}" in
  https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/install.sh)
    if [[ $MODE = partial ]]; then echo 'echo incomplete'; exit 18; fi
    /bin/cat "$SCRIPT";;
  "$ASSET") [[ $MODE != fail ]] || exit 22
    if [[ $MODE = corrupt ]]; then echo no; else /bin/cat "$SCRIPT_BODY"; fi;;
  *) exit 44;;
esac
''')
    mock('docker', '#!'+sys.executable+'\n'+'''import json,sys,os
a=sys.argv[1:]
def out(x): print(json.dumps(x))
with open(os.environ["LOG"],'a') as f: print("docker", *a, file=f)
image='ghcr.io/azuracast/azuracast:0.24.1'
host=os.environ['HOME']
vol={'db':'/var/lib/mysql','stations':'/var/azuracast/stations'}
labels={'com.docker.compose.project.working_dir':host,'com.docker.compose.project':'mock','com.docker.compose.project.config_files':host+'/compose.yaml'}
if a[0]=='context': print('unix://mock')
elif a[:2]==['ps','-a']: print('labo\\t'+image)
elif a[:2]==['ps','-q']: print('a'*64)
elif a[:2]==['container','inspect']:
    out([dict(Name='/labo',Id='a'*64,Image='image',Config=dict(Labels=labels),State=dict(Running=True),HostConfig=dict(Privileged=False,RestartPolicy=dict(Name='no'),NetworkMode='none'),Mounts=[dict(Type='volume',Name=k,Destination=v) for k,v in vol.items()])])
elif a[0]=='compose' and 'config' in a:
    out(dict(services=dict(web=dict(image=image,network_mode='none',volumes=[dict(type='volume',source=k,target=v) for k,v in vol.items()])),volumes={k:dict(name=k) for k in vol}))
elif a[0]=='image': print('image')
elif a[0]=='exec' and a[-1]=='php' and 'RDU_MODE=inspect' in a:
    out(dict(slug='test',owner=1,mount='stream.mp3',on=False,native=os.environ.get('MODE')=='native',settings=False,hash='dry'))
elif a[0]=='exec' and 'status' in a: print('RUNNING '*3)
elif a[0]=='exec' and ('ls' in a or 'listplugins' in a or '--check' in a): pass
else:
    with open(os.environ["LOG"],'a') as f: print('UNEXPECTED',file=f)
    sys.exit(99)
''')
    good=root/'test home'
    folder=good/'RDU-Audio-Lite-v0.1.0-beta.1-installer.11'
    def test(name,expected,rc=1,home=None,mode='',command=cmd,terminal=True,**kw):
        home=home or root/name
        home.mkdir(exist_ok=True)
        (home/'compose.yaml').touch()
        log=root/'log'
        log.write_text('')
        env=dict(PATH=str(tools),HOME=str(home),LANG='fr_FR.UTF-8',PY=sys.executable,MODE=mode,ASSET=url,SCRIPT_BODY=str(dist/"rdu.sh"),SCRIPT=str(script),LOG=str(log),TMPDIR=str(root))
        env.update(kw)
        master,slave=pty.openpty()
        try:
            os.write(master,b'https://test.invalid\n\n')
            res=subprocess.run(['/bin/bash','-c',command],env=env,cwd=home,stdin=slave if terminal else subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=12,text=True)
        finally:
            os.close(slave);os.close(master)
        trace=log.read_text()
        assert 'UNEXPECTED' not in trace,(name,trace)
        assert expected in res.stdout and rc==res.returncode,(name,res.returncode,res.stdout,trace)
        print('OK',name)
        if name=='one-liner': assert 'Recopier' in res.stdout
        return trace
    trace=test('one-liner','Annulé',home=good)
    assert url in trace and not list(good.glob('.rdu-audio-*'))
    for name in ['rdu.sh','rdu.sh.sha256']:
        assert (folder/name).read_bytes()==(dist/name).read_bytes()
        assert (folder/name).stat().st_mode & 0o777==0o600
    assert folder.stat().st_mode & 0o777 ==0o700
    assert 'https://' not in test('local recheck','Configuration d’origine active.',0,home=good,command='bash "$SCRIPT" check')
    assert url not in test('repeat','Cancelled',home=good,command=english)
    assert 'docker stop' not in test('native preflight','RDU Audio restera OFF',mode='native')
    (folder/'rdu.sh').write_text('exit 50')
    assert 'docker' not in test('tampered','Empreinte',home=good)
    assert (folder/'rdu.sh').read_text()=='exit 50'
    (folder/'rdu.sh').unlink()
    (folder/'rdu.sh').symlink_to(script)
    assert 'docker' not in test('symlink','non sûrs',home=good)
    assert 'docker' not in test('corrupt','Empreinte',mode='corrupt')
    assert 'docker' not in test('no release','Échec du téléchargement',mode='fail')
    assert 'docker' not in test('partial launcher','',18,mode='partial')
    assert 'docker stop' not in test('online check','Configuration d’origine active.',0,
                                     command=cmd[:-1]+' -- check)')
    test('no tty','interactif',terminal=False)
    test('remote docker','Docker local',DOCKER_HOST='tcp://test.invalid')
    test('unsupported Python','Python 3.10',PY='/usr/bin/false')
    test('no automatic yes','Utilisation',command='bash "$SCRIPT" --yes')
