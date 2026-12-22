#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
work=$(mktemp -d)
flags=(-std=c++20 -O2 -Wall -Wextra -Wpedantic -pthread -Idsp_core -Isillon -ffp-contract=off)
for test in spatial bridge analyzer meters tone bass dynamics fir peaks protection lazer presence restore stress ladspa transitions sillon web_live web_meters web_startup; do
    options=()
    args=()
    case "$test" in
      web_meters) options=(-DRDU_METERS);;
      web_startup) options=(-DRDU_METERS -DRDU_STARTUP -DRDU_SERVER "-DRDU_CONFIG_DIR=\"$work\""); args=("$work");;
    esac
    "${CXX:-c++}" "${flags[@]}" ${options[@]+"${options[@]}"} "tests/$test.cpp" -o "build/$test"
    if [[ $test = peaks || $test = protection ]]; then
        python3 "tests/$test.py"
    elif [[ $test = web_meters ]]; then
        "build/$test" > "$work/meters.jsonl"
        python3 - "$work/meters.jsonl" <<'PYMETERS'
import json,sys
packets=[json.loads(line) for line in open(sys.argv[1])]
assert len(packets)==4 and packets[0]['corr'] is None
assert packets[1]['corr']>.99 and packets[2]['corr']<-.99
assert packets[1]['compGr']>0 and packets[1]['gr']==0
assert packets[3]['compGr']==0 and packets[3]['gr']>0
assert all(len(p['fft'])==96 and len(p['scope'])==1681 for p in packets)
print('PASS silence, stereo correlation, spectral and scope frames')
PYMETERS
    else
        "build/$test" ${args[@]+"${args[@]}"}
    fi
done
