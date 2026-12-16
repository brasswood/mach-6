#!/bin/bash
set -e -x

probe=/data/reports/mach-6/mach-6-permission-probe-2e41ed383960.txt
printf '%s\n' 'mach-6 public report permission probe: expected readable content' > "$probe"
chmod 0644 "$probe"
