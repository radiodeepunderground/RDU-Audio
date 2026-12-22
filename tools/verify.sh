#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for file in plugin/*.php tests/*.php tools/station.php; do php -l "$file" >/dev/null; done
for file in plugin/*.js tests/*.cjs; do node --check "$file"; done
python3 tests/installer.py
php tests/autodj.php
php tests/reader-test.php
php tests/check-panel.php
bash tools/test-core.sh
bash tools/abi.sh
bash tools/compile-tests.sh
build/effects
build/rt
build/persistence "$(mktemp -d)"
node tests/sync.cjs
node tests/api.cjs
if [[ ${1:-} != --engine-only ]]; then
    node tests/menu-test.cjs
    node tests/autodj.cjs
    node tests/updates.cjs
    node tests/ui.cjs
fi
