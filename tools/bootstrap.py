"""Embedded in the standalone launcher. Keep stdin for interactive confirmation."""
import base64
import binascii
import hashlib
import io
import os
from pathlib import Path
import runpy
import sys
import tempfile
import zipfile

script, expected, *args = sys.argv[1:]
locale = (os.getenv('RDU_LANG') or os.getenv('LC_ALL') or
          os.getenv('LC_MESSAGES') or os.getenv('LANG', ''))
for i, arg in enumerate(args):
    if arg == '--':
        break
    if arg == '--lang' and i+1 < len(args):
        locale = args[i+1]
    elif arg.startswith('--lang='):
        locale = arg[7:]


def fail(en, fr):
    sys.exit('RDU: ' + (fr if locale.lower().startswith('fr') else en))


try:
    payload = Path(script).read_bytes().split(b'\n# RDU-SOURCE-ZIP\n', 1)
    if len(payload) != 2:
        fail('Missing source archive', 'Archive source absente')
    data = base64.b64decode(payload[1].replace(b'#', b'').replace(b'\n', b''), validate=True)
    if hashlib.sha256(data).hexdigest() != expected:
        fail('Damaged source archive', 'Archive source endommagée')
    with tempfile.TemporaryDirectory(prefix='rdu-') as folder, zipfile.ZipFile(io.BytesIO(data)) as archive:
        archive.extractall(folder)
        installer, = Path(folder).glob('RDU-Audio-*/tools/install.py')
        sys.argv = [str(installer), '--guided', *args]
        runpy.run_path(str(installer), run_name='__main__')
except (binascii.Error, zipfile.BadZipFile, ValueError):
    fail('Damaged source archive', 'Archive source endommagée')
except OSError:
    fail('Cannot read or extract the archive', 'Lecture ou extraction de l’archive impossible')
except KeyboardInterrupt:
    fail('Interrupted', 'Interruption de la commande')
