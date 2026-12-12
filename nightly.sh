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
ABLATION_MODE=full ABLATION_ROUNDS=3 \
    ABLATION_VARIANTS="before:006dd5e after:e102d0e before_nobless:006dd5e:SKIP_BLESS=1 after_nobless:e102d0e:SKIP_BLESS=1" \
    bash scripts/ablation/run.sh
