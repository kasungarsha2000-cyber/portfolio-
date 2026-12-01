#!/usr/bin/env bash
# Switches on clean URLs (/services instead of /services.html) for kasunsamarasinghe.com.
#
# Safe to run: it backs up your nginx file, adds the rules, asks nginx to test
# the result, and puts the backup back if anything fails. Running it twice is fine.
#
# Run on the server:   sudo bash nginx-clean-urls.sh
set -uo pipefail

say() { printf '%s\n' "$*"; }

if [ "$(id -u)" -ne 0 ]; then say "Please run it with sudo:   sudo bash $0"; exit 1; fi
command -v nginx   >/dev/null || { say "nginx is not installed on this server."; exit 1; }
command -v python3 >/dev/null || { say "python3 is missing. Run:  sudo apt install -y python3   then try again."; exit 1; }

# 1) Find the nginx file for the site
CONF=""
for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
  [ -f "$f" ] || continue
  if grep -qE 'server_name[^;]*kasunsamarasinghe\.com' "$f"; then CONF=$(readlink -f "$f"); break; fi
done
if [ -z "$CONF" ]; then say "Could not find the nginx file for kasunsamarasinghe.com. Nothing was changed."; exit 1; fi
say "nginx file : $CONF"

if grep -q 'try_files \$uri \$uri\.html' "$CONF"; then
  say "Clean URLs are already switched on. Nothing to do."
  exit 0
fi

# 2) Back it up
BACKUP="$CONF.bak-$(date +%Y%m%d-%H%M%S)"
cp -a "$CONF" "$BACKUP" || { say "Could not make a backup. Nothing was changed."; exit 1; }
say "backup     : $BACKUP"

# 3) Add the clean-URL rules to the HTTPS server block
if ! python3 - "$CONF" <<'PY'
import re, sys

path = sys.argv[1]
with open(path, encoding="utf-8") as fh:
    text = fh.read()

def closing_brace(s, i):
    depth = 0
    for j in range(i, len(s)):
        if s[j] == "{":
            depth += 1
        elif s[j] == "}":
            depth -= 1
            if depth == 0:
                return j
    raise SystemExit("the nginx file has unbalanced { }")

# the HTTPS server block that serves the site (has listen 443, our server_name and a root)
target = None
for m in re.finditer(r"(?m)^\s*server\s*\{", text):
    o = text.index("{", m.start())
    c = closing_brace(text, o)
    body = text[o + 1:c]
    if (re.search(r"listen\s+[^;]*443", body) and re.search(r"server_name[^;]*kasunsamarasinghe\.com", body)
            and re.search(r"(?m)^\s*root\s", body)):
        target = (o, c)
        break
if not target:
    raise SystemExit("could not find the HTTPS (listen 443) block with a root for kasunsamarasinghe.com")
o, c = target
body = text[o + 1:c]

def cut_block(b, start_pattern):
    m = re.search(start_pattern, b)
    if not m:
        return b, False
    ob = b.index("{", m.start())
    cb = closing_brace(b, ob)
    start = b.rfind("\n", 0, m.start()) + 1
    end = cb + 1
    if end < len(b) and b[end] == "\n":
        end += 1
    return b[:start] + b[end:], True

# old pieces that the new rules replace
for pat in (r"location\s+~\*?\s+\\.html\$\s*\{", r"location\s+=\s+/ec2-rc-design-guide\.html\s*\{"):
    removed = True
    while removed:
        body, removed = cut_block(body, pat)

RULES = r"""    # --- clean URLs: /services serves services.html; old .html links redirect (301) ---
    if ($request_uri ~ ^/ec2-rc-design-guide(?:\.html)?(\?.*)?$) { return 301 /service-eurocode-tutoring$1; }
    if ($request_uri ~ ^/index(?:\.html)?(\?.*)?$) { return 301 /$1; }
    if ($request_uri ~ ^/(.+)\.html(\?.*)?$) { return 301 /$1$2; }
    location / {
        try_files $uri $uri.html $uri/ =404;
    }
    # --- end clean URLs ---
"""
m = re.search(r"(?m)^[ \t]*location\s+/\s*\{", body)
if m:
    cb = closing_brace(body, body.index("{", m.start()))
    end = cb + 1
    if end < len(body) and body[end] == "\n":
        end += 1
    body = body[:m.start()] + RULES + body[end:]
else:
    body = body.rstrip() + "\n\n" + RULES
text = text[:o + 1] + body + text[c:]
with open(path, "w", encoding="utf-8") as fh:
    fh.write(text)
print("rules added")
PY
then
  cp -a "$BACKUP" "$CONF"
  say "Could not update the nginx file automatically, so it was left exactly as it was."
  exit 1
fi

# 4) Test, then reload (or restore the backup)
#    nginx's test output goes to a private, randomly named temp file (not a fixed
#    /tmp name another user could pre-create as a symlink), removed on exit.
TESTLOG=$(mktemp) || { cp -a "$BACKUP" "$CONF"; say "Could not create a temp file. Your original nginx file was kept."; exit 1; }
trap 'rm -f "$TESTLOG"' EXIT
if nginx -t 2>"$TESTLOG"; then
  systemctl reload nginx
  say ""
  say "SUCCESS: clean URLs are switched on."
else
  cat "$TESTLOG"
  cp -a "$BACKUP" "$CONF"
  nginx -t >/dev/null 2>&1 && systemctl reload nginx
  say ""
  say "nginx did not accept the new settings, so your original file was put back. Nothing changed."
  exit 1
fi

# 5) Quick check from the server itself
if command -v curl >/dev/null; then
  check() { curl -sk -o /dev/null -w "%{http_code} %{redirect_url}" --resolve kasunsamarasinghe.com:443:127.0.0.1 "https://kasunsamarasinghe.com$1"; }
  say ""
  say "Checks (what you should see in brackets):"
  say "  /services       -> $(check /services)      [200]"
  say "  /services.html  -> $(check /services.html) [301 https://kasunsamarasinghe.com/services]"
  say "  /index.html     -> $(check /index.html)    [301 https://kasunsamarasinghe.com/]"
fi
