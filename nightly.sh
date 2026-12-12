#!/bin/bash
set -e -x

# Add cargo to $PATH
export PATH=~/.cargo/bin:$PATH
export NIGHTLY=1

# Get npm dependencies (i.e., typescript)
npm ci

# Get the websites suite
git submodule update --init

# Run the baseline ablation benchmarks through the full suite
ABLATION_MODE=full ABLATION_PATCH=0 ABLATION_ROUNDS=4 \
    ABLATION_VARIANTS="before:006dd5e after:e102d0e control:41d19bb" \
    bash scripts/ablation/run.sh
