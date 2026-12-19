#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source tools/flags.sh
mkdir -p build
"${CXX:-c++}" "${flags[@]}" -O1 -g -fsanitize=address,undefined -fno-sanitize-recover=all -fno-omit-frame-pointer \
    '-DRDU_CONFIG_DIR="/nonexistent"' tests/effects.cpp plugins/ladspa/control.cpp -o build/sanitize
build/sanitize
