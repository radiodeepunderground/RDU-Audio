#!/usr/bin/env bash
# Stage a test kit. No installation, station changes or Docker calls.
set -euo pipefail
# The private kit directory stays 0700. Its two bind mounts must be readable by the container UID.
umask 022
cd "$(dirname "$0")/.."
[[ $(uname -s) = Linux ]] || { echo "Build on Linux with ladspa-sdk" >&2; exit 2; }
if (( $# != 4 )); then echo 'Usage: bash tools/build-linux.sh station_slug https_host owner_id mount.mp3' >&2; exit 2; fi
slug=$1; host=$2; owner=$3; mount=$4
[[ $slug =~ ^[a-z][a-z0-9_]{0,39}$ && $host =~ ^[a-z0-9][a-z0-9.-]*(:[0-9]{1,5})?$ &&
   $owner =~ ^[1-9][0-9]{0,8}$ && $mount =~ ^[a-zA-Z0-9_-]+\.mp3$ ]] || { echo 'Invalid station binding' >&2; exit 2; }
root=/var/azuracast/stations/$slug/config
source tools/flags.sh
mkdir -p build
out=$(mktemp -d "$PWD/build/kit-XXXXXXXX")
mkdir "$out/plugin"
for file in Bank.php Console.php Page.php Rack.php Reader.php Transport.php events.php factory.json library.html monitor.js panels.js ports.json rack.css rack.html rack.js studies.json view.html workspace.html; do
    install -m 644 "plugin/$file" "$out/plugin/$file"
done
cat > "$out/plugin/Binding.php" <<PHP
<?php
declare(strict_types=1);
namespace Plugin\DeepDiastema;
final class Binding {
    public const ROOT='$root';
    public const STATION='$slug';
    public const HOST='$host';
    public const OWNER=$owner;
    public const STREAM='/listen/$slug/$mount';
}
PHP
"${CXX:-c++}" "${flags[@]}" "-DRDU_CONFIG_DIR=\"$root/.rdu-beta\"" -fvisibility=hidden -shared -fPIC -Wl,-z,defs \
    plugins/ladspa/{plugin,control}.cpp -o "$out/rdubeta.so"
chmod 755 "$out/plugin"
chmod 644 "$out/plugin/"* "$out/rdubeta.so"
printf '%s\n' 'radio = ladspa.rdubeta(radio)' > "$out/processor.liq"
(cd "$out"; sha256sum plugin/* processor.liq rdubeta.so > SHA256SUMS; sha256sum --quiet -c SHA256SUMS)
echo "$out"
