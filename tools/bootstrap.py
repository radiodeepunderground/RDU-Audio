"""Embedded in the standalone launcher. Keep stdin for interactive confirmation."""
import base64
import hashlib
import io
from pathlib import Path
import runpy
import sys
import tempfile
import zipfile

script, expected, *args = sys.argv[1:]
payload = Path(script).read_bytes().split(b'\n# RDU-SOURCE-ZIP\n', 1)
if len(payload) != 2:
    sys.exit('RDU: missing source archive')
data = base64.b64decode(payload[1].replace(b'#', b'').replace(b'\n', b''), validate=True)
if hashlib.sha256(data).hexdigest() != expected:
    sys.exit('RDU: damaged source archive')
with tempfile.TemporaryDirectory(prefix='rdu-') as folder, zipfile.ZipFile(io.BytesIO(data)) as archive:
    archive.extractall(folder)
    # Keep Ctrl+C in the installer's own recovery handler.
    installer, = Path(folder).glob('RDU-Audio-*/tools/install.py')
    sys.argv = [str(installer), '--guided', *args]
    runpy.run_path(str(installer), run_name='__main__')
