#!/bin/bash
set -e -x

root=/data/reports/mach-6
published="$root/1797455673:probe-htaccess-20261216:21e34f85"
stat -c '%a %n' "$published/.htaccess"
cat "$published/.htaccess"
grep -Fx '1797455673:probe:21e34f85:ng' "$published/htaccess-probe-20261216-a28056.txt"
grep -F 'htaccess probe target a28056' "$root/1797455673:probe:21e34f85:ng/index.html"
grep -F 'rewrite fallback a28056' "$root/htaccess-probe-20261216-a28056-rewrite/index.html"
grep -F 'redirect fallback a28056' "$root/htaccess-probe-20261216-a28056-redirect/index.html"
for name in 1797455673:probe:21e34f85:ng htaccess-probe-20261216-a28056-rewrite htaccess-probe-20261216-a28056-redirect 1797455673:probe-htaccess-20261216:21e34f85; do
    rm -r -- "$root/$name"
    test ! -e "$root/$name"
    printf 'REMOVED=%s\n' "$root/$name"
done
# Avoid publishing an empty report for this cleanup run.
rmdir target/all_websites_report
