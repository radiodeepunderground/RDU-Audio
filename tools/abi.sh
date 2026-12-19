#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
source tools/flags.sh
if [[ $(uname -s) = Linux ]]; then
    kit=$(bash tools/build-linux.sh test studio.invalid 1 test.mp3)
    module="$kit/rdubeta.so"
    for file in "$kit"/plugin/*.php; do php -l "$file" >/dev/null; done
else
    flags+=(-Itests/abi)
    module=build/rdubeta.so
    "${CXX:-c++}" "${flags[@]}" -dynamiclib '-DRDU_CONFIG_DIR="/nonexistent"' plugins/ladspa/{plugin,control}.cpp -o "$module"
fi
"${CXX:-c++}" "${flags[@]}" tests/abi.cpp -ldl -o build/abi
RDU_DIASTEMA_TEST_DIR=$(mktemp -d) build/abi "$module"
