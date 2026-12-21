#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# RDU Audio Lite · guided installation on a private, off-air AzuraCast host.
# The bootstrap is excluded from the embedded source ZIP to avoid a checksum cycle.
set -euo pipefail
umask 077
unset CDPATH

release='v0.1.0-beta.1-installer.12'
rdu_sha='5f70ab292e56e3ff11dae9dbb77b866a9d245748f6b4e9e5961a422794c8c83e'
url='https://raw.githubusercontent.com/radiodeepunderground/RDU-Audio/main/dist/rdu.sh'

locale_name=${RDU_LANG:-${LC_ALL:-${LC_MESSAGES:-${LANG:-en}}}}
say() {
    case "$locale_name" in
        [fF][rR]*) printf '%s\n' "$2" ;;
        *)       printf '%s\n' "$1" ;;
    esac
}
fail() { say "$1" "$2" >&2; exit 1; }

action=${1-install}
case "$action" in
    install|check) ;;
    *) fail 'Usage: bash install.sh [install|check]' 'Utilisation : bash install.sh [install|check]' ;;
esac
(( $# <= 1 )) || fail 'Unexpected arguments.' 'Arguments inattendus.'
[[ $(uname -s) == Linux && -z ${DOCKER_HOST:-} ]] ||
    fail 'Use the Linux host with local Docker.' 'Utilisez l’hôte Linux avec Docker local.'
[[ -t 0 ]] || fail 'Open an interactive SSH terminal.' 'Ouvrez un terminal SSH interactif.'
[[ ${HOME:-} == /* && -d $HOME ]] || fail 'Invalid home directory.' 'Dossier personnel invalide.'
for tool in bash curl python3 docker tar sha256sum; do
    command -v "$tool" >/dev/null || fail "Missing command: $tool" "Commande manquante : $tool"
done
python3 -I -c 'import sys; sys.exit(sys.version_info < (3, 10))' ||
    fail 'Python 3.10+ required.' 'Python 3.10 ou plus récent requis.'

printf 'RDU Audio Lite · %s\n' "$release"
say 'Private test only. Back up first. Installation interrupts the station.' \
    'Test privé hors antenne uniquement. Sauvegardez vos données avant la coupure de la station.'

# The standalone launcher already requires Python. No unzip, Git or GitHub token needed.
folder="$HOME/RDU-Audio-Lite-$release"
python3 -I - "$folder" "$url" "$rdu_sha" "$locale_name" <<'PY'
import hashlib
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile

folder, url, rdu_sha, language = sys.argv[1:]
dest = Path(folder)
def msg(en, fr):
    return fr if language.lower().startswith("fr") else en

def stop(en, fr):
    sys.exit("RDU Audio · " + msg(en, fr))

def verify(script, checksum):
    if (hashlib.sha256(script).hexdigest() != rdu_sha
            or checksum != (rdu_sha + "  rdu.sh\n").encode()):
        stop("Invalid installer checksum.", "Empreinte de l’installateur incorrecte.")

def private(path, kind):
    info = path.lstat()
    return kind(info.st_mode) and info.st_uid == os.geteuid() and not info.st_mode & 0o077

def prepare():
    if os.path.lexists(dest):
        if (not private(dest, stat.S_ISDIR)
                or any(not private(dest / name, stat.S_ISREG)
                       for name in ("rdu.sh", "rdu.sh.sha256"))):
            stop("Unsafe folder or files. Nothing overwritten.",
                 "Dossier ou fichiers non sûrs. Aucun écrasement.")
        verify((dest / "rdu.sh").read_bytes(), (dest / "rdu.sh.sha256").read_bytes())
        return

    print(msg("Downloading from GitHub…", "Téléchargement depuis GitHub…"), flush=True)
    script = subprocess.check_output([
        "curl", "-q", "-fsSL", "--proto", "=https", "--proto-redir", "=https",
        "--connect-timeout", "15", "--max-time", "120", "--max-filesize", "8388608", url
    ])
    checksum = (rdu_sha + "  rdu.sh\n").encode()
    verify(script, checksum)
    # Publish both files together only after verification. Retain them for rollback.
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".rdu-") as tmp:
        stage = Path(tmp) / "verified"
        stage.mkdir(mode=0o700)
        (stage / "rdu.sh").write_bytes(script)
        (stage / "rdu.sh.sha256").write_bytes(checksum)
        stage.rename(dest)

try:
    prepare()
except subprocess.CalledProcessError:
    stop("Download failed.", "Échec du téléchargement.")
except OSError as error:
    sys.exit("RDU Audio · " + str(error))
PY

cd -- "$folder"
say "Verified installer saved in $folder" "Installateur vérifié dans $folder"
printf '  bash %q check\n  bash %q rollback\n' "$folder/rdu.sh" "$folder/rdu.sh"
# Guided install performs the same preflight as check, then asks for the exact
# container name. Preserve the SSH terminal and the original recovery handler.
exec bash ./rdu.sh "$action"
