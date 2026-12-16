#!/bin/bash
set -e -x

root=/data/reports/mach-6
tag=htaccess-probe-20261216-a28056
target="$(date +%s):probe:$(git rev-parse --short=8 HEAD):ng"
rewrite="$root/$tag-rewrite"
redirect="$root/$tag-redirect"
shim=target/all_websites_report
mkdir -m 0755 "$root/$target" "$rewrite" "$redirect"
mkdir -p "$shim"
printf '%s\n' '<html><body>htaccess probe target a28056</body></html>' > "$root/$target/index.html"
printf 'RewriteEngine On\nRewriteRule ^(.*)$ ../%s/ [R=302,L]\n' "$target" > "$rewrite/.htaccess"
printf 'Redirect 302 /reports/mach-6/%s-redirect/ /reports/mach-6/%s/\n' "$tag" "$target" > "$redirect/.htaccess"
printf '%s\n' '<html><body>rewrite fallback a28056</body></html>' > "$rewrite/index.html"
printf '%s\n' '<html><body>redirect fallback a28056</body></html>' > "$redirect/index.html"
cp "$rewrite/.htaccess" "$shim/.htaccess"
printf '%s\n' '<html><body>published shim fallback a28056</body></html>' > "$shim/index.html"
printf '%s\n' "$target" > "$shim/$tag.txt"
chmod 0755 "$shim"
chmod 0644 "$root/$target/index.html" "$rewrite/.htaccess" "$rewrite/index.html" "$redirect/.htaccess" "$redirect/index.html" "$shim/.htaccess" "$shim/index.html" "$shim/$tag.txt"
stat -c '%a %n' "$root/$target" "$rewrite" "$redirect" "$rewrite/.htaccess" "$redirect/.htaccess" "$shim/.htaccess"
printf 'PROBE_TARGET=%s\nPROBE_REWRITE=%s-rewrite\nPROBE_REDIRECT=%s-redirect\n' "$target" "$tag" "$tag"
