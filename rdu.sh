#!/usr/bin/env bash
set -eu
if ! command -v python3 >/dev/null 2>&1; then
    locale=${RDU_LANG:-${LC_ALL:-${LC_MESSAGES:-${LANG:-en}}}}
    next=0
    for option in "$@"; do
        if (( next )); then locale=$option; next=0; continue; fi
        case "$option" in
            --lang) next=1 ;;
            --lang=*) locale=${option#*=} ;;
            --) break ;;
        esac
    done
    case "$locale" in
        [fF][rR]*) echo "RDU · Python 3.10 ou supérieur requis" >&2 ;;
        *) echo "RDU · Python 3.10 or later required" >&2 ;;
    esac
    exit 1
fi
cd -- "$(dirname -- "$0")"
exec python3 -I tools/install.py --guided "$@"
