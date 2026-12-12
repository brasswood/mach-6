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

mkdir -p "$OUT/bin"
# TODO(later commit in this series): build each variant's baseline-only
# benchmark binary into "$OUT/bin/<name>".

n=${#VARIANTS[@]}
for ((round = 0; round < ROUNDS; round++)); do
    for ((i = 0; i < n; i++)); do
        variant=${VARIANTS[$(((i + round) % n))]}
        name=${variant%%:*}
        BASELINE_ONLY=1 "$OUT/bin/$name" --bench "${SITES[@]}" 2>/dev/null \
            | grep -P '\t' | grep -v '^site' \
            | sed "s/^/ABL\t$name\t$round\t/"
    done
done
