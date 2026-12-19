#!/usr/bin/env bash
# Explicitly run on an isolated Linux test machine with Docker. No station data.
set -euo pipefail
cd "$(dirname "$0")/.."
image=ghcr.io/azuracast/azuracast:0.24.1
docker image inspect "$image" >/dev/null
kit=$(bash tools/build-linux.sh test studio.invalid 1 test.mp3)
umask 077
python3 - <<'PY' > "$kit/test.env"
import secrets
for key in ['MYSQL_ROOT_PASSWORD','MYSQL_PASSWORD','APPLICATION_KEY']:
    print(key+'='+secrets.token_hex(32))
print('AZURACAST_DISABLE_TELEMETRY=true')
PY
name="rdu-test-$(date +%s)-$$"
id=$(docker run -d --name "$name" --hostname beta-lab --network none --pull=never \
    --label rdu.beta=lab --env-file "$kit/test.env" \
    --mount "type=bind,src=$kit/plugin,dst=/var/azuracast/www/plugins/rdu-beta,readonly" \
    --mount "type=bind,src=$kit/rdubeta.so,dst=/usr/lib/ladspa/rdubeta.so,readonly" "$image")
echo "Isolated fixture: $name"
trap 'docker stop --time 45 "$id" >/dev/null' EXIT
[[ $(docker inspect -f '{{.HostConfig.NetworkMode}} {{.Config.Hostname}} {{index .Config.Labels "rdu.beta"}}' "$id") = 'none beta-lab lab' ]]
[[ -z $(docker port "$id") ]]
run(){ docker exec -i -u azuracast "$id" "$@"; }
for i in {1..100}; do
    if docker logs "$id" 2>&1 | grep 'Services started up and ready' >/dev/null &&
       docker exec "$id" supervisorctl status php-fpm 2>/dev/null | grep -q RUNNING; then break; fi
    sleep 1
done
run sh -c 'cat >/tmp/beta-init.php' <tests/azuracast/fixture.php
run php /tmp/beta-init.php create </dev/null
run php /tmp/beta-init.php start </dev/null
station(){
    docker exec "$id" supervisorctl status station_1:station_1_backend station_1:station_1_frontend |
        awk '/RUNNING/{print $1,$4; n++} END{if(n!=2)exit 1}'
}
for i in {1..75}; do
    if station >/dev/null && run test -S /var/azuracast/stations/test/config/.rdu-beta/control.sock </dev/null; then break; fi
    sleep 1
done
initial=$(station)
run python3 -u - <tests/azuracast/probe.py
[[ $(station) = "$initial" ]]
echo 'PASS unchanged AutoDJ and Icecast processes. The test container will stop. Volumes are preserved.'
