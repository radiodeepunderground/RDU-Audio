"""Write a deterministic source ZIP from an explicitly staged Git tree."""
from pathlib import Path
import base64, hashlib, re, shlex, subprocess, zipfile

# Only the two visually reviewed synthetic test captures can bypass the UTF-8 scan.
captures = {
    'deep-diastema.png': '14c7cc7970c705bcc4585748a39fc6472b207a6cb4c16bdfbbf801649b0c4462',
    'sillon-89.png': 'da53cb03208e8883070049dd2a35d0628d52b6957b3f136519c578e56b36446e',
}
logos = ('rdu-dark.svg', 'rdu-light.svg')
version = '0.1.0-beta.1-installer.9'
name_base = 'RDU-Audio-' + version


root = Path(__file__).resolve().parents[1]
def git(*args):
    return subprocess.check_output(['git', *args], cwd=root)

def package():
    git('diff','--cached','--check')
    git('diff','--exit-code')
    records = git('ls-files','--stage','-z').decode().split('\0')
    files = {}
    for entry in filter(None, records):
        meta, name = entry.split('\t',1)
        mode, digest, stage = meta.split()
        if mode not in ('100644','100755') or stage!='0':
            raise ValueError(name)
        # Generated distribution must never contain a copy of itself.
        if name in ('dist/rdu.sh', 'dist/rdu.sh.sha256'):
            continue
        if not (name in captures or name in logos or name in ('GUIDE.md','rdu.sh','LICENSE-DEEP','.gitignore','README.md','VALIDATION.md','package.json','package-lock.json',
                         '.github/workflows/verify.yml') or
                re.fullmatch(r'(?:dsp_core|sillon|plugins/ladspa|plugin|tools|tests(?:/abi|/azuracast)?)/[A-Za-z0-9_-]+\.(?:hpp|h|cpp|php|py|cjs|js|css|html|json|txt|sh)',name)):
            raise ValueError(name)
        data = git('cat-file','blob',digest)
        if name in captures:
            if hashlib.sha256(data).hexdigest() != captures[name]:
                raise ValueError('Unreviewed screenshot: '+name)
            files[name] = data
            continue
        text = data.decode('utf-8')
        if re.search(r'(?i)\x00|/[U]sers/|/[V]olumes/|/[h]ome/|192\.168\.|@gmail\.|deep[_]lab|rdu-rack[-]prive|-----BEGIN [A-Z ]*PRIVATE KEY|github[_]pat_|ghp_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16}',text):
            raise ValueError('Check private content: '+name)
        if name in ('plugin/Binding.php','plugin/station.json'):
            raise ValueError(name)
        files[name] = data
    for name in (*captures, *logos, 'GUIDE.md','rdu.sh','tools/bootstrap.py','tests/installer.py',
                 'README.md','VALIDATION.md','LICENSE-DEEP','plugin/events.php','plugins/ladspa/plugin.cpp','tests/ui.cjs','tests/preset-files.cjs','tools/install.py','tools/station.php'):
        if name not in files: raise ValueError(name)
    for name in ('README.md','GUIDE.md','VALIDATION.md'):
        for link in re.findall(r'(?:\]\(|(?:src|srcset|href)=")([^)"#]+)',files[name].decode()):
            if not link.startswith('https://') and link not in files: raise ValueError(link)
    # Both the AzuraCast workspace and the separate console must identify this build.
    for name in ('plugin/workspace.html', 'plugin/rack.html'):
        label = re.findall(r'class="rdu-version">([^<]+)<', files[name].decode())
        if len(label) != 1 or not label[0].endswith('Lite · v' + version):
            raise ValueError('Inconsistent Lite version in ' + name)
    if not files['GUIDE.md'].decode().splitlines()[0].endswith(' · ' + version):
        raise ValueError('Inconsistent Lite version in GUIDE.md')
    return files

if __name__=='__main__':
    files=package()
    out=root/'build'/(name_base+'.zip')
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out,'w') as archive:
        for name,data in sorted(files.items()):
            item=zipfile.ZipInfo(name_base+'/'+name,(2026,1,1,0,0,0))
            item.external_attr=0o100644<<16
            item.compress_type=zipfile.ZIP_DEFLATED
            archive.writestr(item,data)
    with zipfile.ZipFile(out) as archive:
        assert archive.testzip() is None and len(archive.namelist())==len(files)
        for name in archive.namelist():
            assert archive.read(name)==files[name.split('/',1)[1]]
    checksum=hashlib.sha256(out.read_bytes()).hexdigest()
    out.with_suffix('.zip.sha256').write_text(checksum+'  '+out.name+'\n')
    launcher = out.parent/'rdu.sh'
    code = shlex.quote(files['tools/bootstrap.py'].decode())
    header = ('#!/usr/bin/env bash\nset -eu\nexec python3 -I -c '+code+
              ' "$0" '+checksum+' "$@"\n# RDU-SOURCE-ZIP\n')
    body = b''.join(b'#'+line for line in base64.encodebytes(out.read_bytes()).splitlines(True))
    launcher.write_bytes(header.encode()+body)
    digest = hashlib.sha256(launcher.read_bytes()).hexdigest()
    launcher.with_suffix('.sh.sha256').write_text(digest+'  rdu.sh\n')
    subprocess.run(['bash','-n',launcher], check=True)
    subprocess.run(['bash',launcher,'--help'], check=True, stdout=subprocess.DEVNULL)
    print(len(files),'verified source files',checksum)
    print('rdu.sh',digest)
