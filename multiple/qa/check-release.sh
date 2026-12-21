#!/bin/bash
set -eu
cd "$(dirname "$0")"
target="${1:-$PWD/index.html}"
mkdir -p review/release
runcheck(){
 local label="$1"
 shift
 if "$@" >"review/release/$label.log" 2>&1; then echo "PASS $label"; else cat "review/release/$label.log";return 1;fi
}
for f in src/*.js;do node --check "$f";done
for group in "verify pro-checks perf-check" "complete-check readiness resilience" "long-check arithmetic fields" "audit final-shot" "deals-check sensitivity";do
 ids=""
 for test in $group;do runcheck "$test" node "$test.cjs" "$target" & ids="$ids $!";done
 for pid in $ids;do wait "$pid";done
done
swiftc webkit-smoke.swift -o review/wkcheck
runcheck webkit review/wkcheck "$target"
shasum -a 256 "$target"
