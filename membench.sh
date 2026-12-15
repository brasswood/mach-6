#!/usr/bin/env bash

smaps-profiler -g mem.svg -c all_websites &
profiler_pid=$!

trap 'kill -INT "$profiler_pid" 2>/dev/null; wait "$profiler_pid" 2>/dev/null' EXIT

cargo bench --bench all_websites
status=$?

trap - EXIT
kill -INT "$profiler_pid"
wait "$profiler_pid"

exit "$status"
