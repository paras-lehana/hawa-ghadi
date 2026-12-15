#!/usr/bin/env bash
# Pre-publish checks for the public repository. Fails on anything that must never ship:
# secrets, private notes, build artefacts, banned code patterns, or a repository over 10 MB.
#
# Usage: scripts/preflight.sh
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "PREFLIGHT FAILED: $1" >&2; exit 1; }

echo "--> tracked files that must never be published"
if git ls-files | grep -E '(^|/)\.env$|(^|/)\.env\.[^e]|^docs/|node_modules/|/dist/|coverage/' ; then
  fail "private or generated files are tracked"
fi

echo "--> absolute local paths in tracked files (a temporary workaround that points at this PC)"
if git grep -nIE '[A-Za-z]:[/\\]Users[/\\]|/Users/[A-Za-z0-9_.-]+/|AppData[/\\]Local' -- . ':!package-lock.json' ; then
  fail "an absolute local path is tracked"
fi

echo "--> secret patterns in tracked files"
if git grep -nE 'AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[0-9A-Za-z]{36}' -- . ; then
  fail "a secret-looking value is tracked"
fi

echo "--> banned code patterns in sources"
SRC=(packages/core/src apps/server/src apps/web/src e2e)
if git grep -nE 'console\.(log|debug|info)|eslint-disable|@ts-ignore|@ts-expect-error|TODO|FIXME|: any\b|\bas any\b' -- "${SRC[@]}" ; then
  fail "banned pattern found"
fi

echo "--> type casts other than 'as const' (ESLint enforces this on the syntax tree; this is a second look)"
# Comments and quoted test names say things like "typed as Hindi", so only code lines are checked.
if git grep -nP '\bas (?!const\b)[A-Z{\[(][A-Za-z]' -- "${SRC[@]}" \
  | grep -vE '^[^:]+:[0-9]+:[[:space:]]*(\*|//|/\*)' \
  | grep -vE "(it|describe|test)\(['\"]" \
  | grep -vE '^[^:]+:[0-9]+:[[:space:]]*import |\* as ' ; then
  fail "a type cast was found"
fi

echo "--> mis-encoded text (UTF-8 bytes decoded as Windows-1252, e.g. an em dash shown as three characters)"
if LC_ALL=C.UTF-8 git grep -nP '\x{00C3}[\x{0080}-\x{00BF}]|\x{00E2}\x{20AC}|\x{00C2}[\x{00A0}-\x{00BF}]' -- "${SRC[@]}" '*.md' ; then
  fail "mojibake found; re-save the file as UTF-8"
fi

echo "--> control characters in sources (a mangled escape, e.g. a backspace where \\b was meant)"
if git grep -nP '[\x00-\x08\x0B\x0C\x0E-\x1F]' -- "${SRC[@]}" ; then
  fail "a control character was found; rewrite the escape sequence"
fi

echo "--> constants and helpers defined once (shared values live in core or one web lib module)"
DUPES=$(git grep -hoE '^export (const|function) [A-Za-z_][A-Za-z0-9_]*|^(const|function) [A-Z][A-Z0-9_]{3,}\b' -- \
  packages/core/src apps/server/src apps/web/src ':!**/__tests__/**' \
  | awk '{print $NF}' | sort | uniq -d)
if [ -n "${DUPES}" ] ; then
  echo "${DUPES}"
  fail "the names above are defined in more than one file"
fi

echo "--> size budget (non-test source lines; breadth belongs in data tables)"
SRC_LINES=$(git ls-files -- packages/core/src apps/server/src apps/web/src | grep -E '\.(ts|tsx|css)$' \
  | grep -vE '__tests__|\.test\.' | xargs cat | wc -l)
# A ceiling, not a target: measured 2026-11-29 at 20.9k non-test lines (core 9.2k incl. 2.5k of domain
# tables; server 2.7k; web 9.0k incl. 1.8k CSS) for four engines, three AI jobs and a five-tab app. The
# rise from 19.8k (2026-11-19) is long functions split into small named modules, each with its header.
# Raise it only with a reason in the commit. 2026-11-30: 21.4k with the /demo and /demo-reel pages and
# the /media folder (about 0.4k lines: two lazy pages, the player, the caption, the media route).
# 2026-11-30, 0.4.0: 25.9k (core 9.5k, server 3.4k, web 13.0k incl. 3.0k CSS). The 4.5k added since
# 0.3.0 are features, not growth by repetition: Google place suggestions, the air grid and heatmap
# tiles (server 0.5k, contracts 0.1k), the map components and their lib (web 1.5k), the redesigned
# home page with hand-drawn SVG and its motion (1.8k, of which 0.8k CSS), the demo pages and short
# links (0.4k), and the 0.4 polish (quote labels, the article helper, mask advice with its trace).
# 0.4.1: 26.0k with the fixes CI and the launch-video capture found (India's date and clock for
# every plan with the zone helper moved into core, Ask without outing ids, one row per place).
# 0.4.3: 26.2k with AI resilience (retry rounds over the models with their timing module, a waiting line
# for model slots, one more try after a refused reply, a restated mode dropped from an Ask proposal).
BUDGET=26300
echo "    ${SRC_LINES} lines (budget ${BUDGET})"
[ "${SRC_LINES}" -le "${BUDGET}" ] || fail "source is ${SRC_LINES} lines (budget ${BUDGET})"
BIG_DIR=$(git ls-files -- packages/core/src apps/server/src apps/web/src | grep -vE '__tests__' \
  | xargs -n1 dirname | sort | uniq -c | sort -rn | awk '$1 > 20 {print $2" ("$1" files)"}')
[ -z "${BIG_DIR}" ] || fail "folders over 20 source files: ${BIG_DIR}"

echo "--> repository size"
SIZE_KB=$(git count-objects -v | awk '/size-pack/ {print $2}')
LOOSE_KB=$(git count-objects -v | awk '/^size:/ {print $2}')
TOTAL_KB=$((SIZE_KB + LOOSE_KB))
echo "    ${TOTAL_KB} KB"
[ "${TOTAL_KB}" -lt 10240 ] || fail "repository is ${TOTAL_KB} KB (limit 10 MB)"

echo "==> preflight passed"
