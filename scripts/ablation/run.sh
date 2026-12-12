#!/bin/bash
# Builds each ablation variant with a baseline-only benchmark mode, then runs
# the variants' baseline benchmarks interleaved over several rounds so that
# machine drift affects every variant alike. Prints one tab-separated line per
# website per run, prefixed with "ABL", the variant, and the round.
set -euo pipefail

ROOT=$(pwd)
OUT="$ROOT/target/ablation"
ROUNDS=${ABLATION_ROUNDS:-10}
# Optional space-separated website names, for quick local checks
read -r -a SITES <<< "${ABLATION_SITES:-}"
# name:mach-6 commit
VARIANTS=(
    before:006dd5e
    a1:a86c2a1
    a12:f79007c
    a123:01afe5a
    after:e102d0e
)
if [ -n "${ABLATION_VARIANTS:-}" ]; then
    read -r -a VARIANTS <<< "$ABLATION_VARIANTS"
fi
# "baseline" runs only the baseline benchmark. "full" runs the whole
# all_websites suite, as the regular nightly does, and reports its baseline.
MODE=${ABLATION_MODE:-baseline}
lscpu || true

mkdir -p "$OUT/bin"
git -C stylo fetch --quiet origin '+refs/heads/*:refs/remotes/origin/*'
for variant in "${VARIANTS[@]}"; do
    name=${variant%%:*}
    ref=${variant#*:}
    wt="$OUT/wt-$name"
    git worktree remove --force "$wt" 2>/dev/null || rm -rf "$wt"
    git worktree prune
    git worktree add --detach "$wt" "$ref"
    stylo_ref=$(git -C "$wt" ls-tree HEAD stylo | awk '{print $3}')
    rm -rf "$wt/stylo" "$wt/websites"
    git -C stylo worktree prune
    git -C stylo worktree add --detach "$wt/stylo" "$stylo_ref"
    ln -s "$ROOT/websites" "$wt/websites"
    ln -s "$ROOT/node_modules" "$wt/node_modules"
    # The patch moves code in the benchmark binary, so full-suite runs can set
    # ABLATION_PATCH=0 to measure the same binaries the regular nightly builds.
    if [ "${ABLATION_PATCH:-1}" = 1 ]; then
        git -C "$wt" apply "$ROOT/scripts/ablation/baseline_only.patch"
    fi
    echo "ABLVARIANT	$name	$ref	$stylo_ref"
    bin=$(cd "$wt" && cargo bench --no-default-features \
        --features detailed_statistics,time_fast_rejecting --no-run \
        --message-format=json \
        | python3 -c '
import json, sys
for line in sys.stdin:
    m = json.loads(line)
    if m.get("reason") == "compiler-artifact" and m["target"]["name"] == "all_websites" and m.get("executable"):
        print(m["executable"])
')
    cp "$bin" "$OUT/bin/$name"
done

n=${#VARIANTS[@]}
for ((round = 0; round < ROUNDS; round++)); do
    for ((i = 0; i < n; i++)); do
        variant=${VARIANTS[$(((i + round) % n))]}
        name=${variant%%:*}
        if [ "$MODE" = full ]; then
            "$OUT/bin/$name" --bench "${SITES[@]}" > /dev/null 2>&1
            python3 scripts/ablation/report_to_abl.py \
                "$OUT/wt-$name/target/all_websites_report/report.json" \
                | sed "s/^/ABL\t$name\t$round\t/"
        else
            BASELINE_ONLY=1 "$OUT/bin/$name" --bench "${SITES[@]}" 2>/dev/null \
                | grep -P '\t' | grep -v '^site' \
                | sed "s/^/ABL\t$name\t$round\t/"
        fi
    done
done
