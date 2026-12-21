#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source tools/flags.sh
mkdir -p build
work=$(mktemp -d)
work=$(cd "$work" && pwd -P)
mkdir -m 700 "$work/.rdu-beta"
printf '%s\n' "$work" > build/test-root
flags+=("-DRDU_CONFIG_DIR=\"$work/.rdu-beta\"")
for test in effects host rt persistence;do
    "${CXX:-c++}" "${flags[@]}" tests/$test.cpp plugins/ladspa/control.cpp -o build/$test
done
