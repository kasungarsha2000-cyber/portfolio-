# Deploying kasunsamarasinghe.com to a Linux server

The site is 100% static HTML/CSS/JS — no server-side rendering. Any Linux
web server (nginx, Apache, Caddy) can serve it.

## What ships to the server

Everything in this folder **except** the paths listed in `.deployignore`:

- 42 pages: home, services, pricing, blog, 16 service pages,
  13 blog articles, 8 software guides and `privacy/index.html`
- `ec2-rc-design-guide.html`: not a page, only a forward from the old
  calculator address to the EC2 concrete lectures page (Google still lists it)
- `style.css`, `blog.css`, `service-detail.css`, `main.js`
- `fonts/` (self-hosted Plus Jakarta Sans and Bebas Neue)
- `images/`
- `sitemap.xml`, `robots.txt`

## Option A — upload the ready-made zip (easiest)

A packaged copy of exactly what the server needs is built into
`release/V4.zip`.
It contains only files the pages use.

1. Upload the zip to the server (WinSCP, FileZilla, or `scp`):
   ```bash
   scp release/V4.zip user@server:/tmp/
   ```
2. On the server, back up the current site and unzip the new one into the web root:
   ```bash
   sudo cp -a /var/www/kasunsamarasinghe.com /var/www/kasunsamarasinghe.com.bak-$(date +%F)
   sudo unzip -o /tmp/V4.zip -d /var/www/kasunsamarasinghe.com
   sudo chown -R www-data:www-data /var/www/kasunsamarasinghe.com
   sudo nginx -t && sudo systemctl reload nginx
   ```
   `unzip -o` overwrites changed files. Old files that no longer exist locally
   stay on the server (harmless); use Option B if you want them removed.
3. **Old calculator page:** `ec2-rc-design-guide.html` in the zip is now a small
   forward to the EC2 concrete lectures page, so Google moves the old address's
   search traffic there. Keep it. Only its old assets need deleting, once:
   ```bash
   sudo rm -rf /var/www/kasunsamarasinghe.com/ec2-design
   ```
4. **Recommended once: send `www.` to the main address** (see
   "Search Console: www duplicates" below).

## Option B — rsync from this folder

```bash
rsync -avz --delete --exclude-from='.deployignore' ./ \
  user@server:/var/www/kasunsamarasinghe.com/
```

- `--delete` removes files on the server that no longer exist locally
- `--exclude-from='.deployignore'` skips everything listed there

## nginx server block

```nginx
server {
    listen 80;
    server_name kasunsamarasinghe.com www.kasunsamarasinghe.com;
    return 301 https://kasunsamarasinghe.com$request_uri;
}

server {
    listen 443 ssl http2;
    server_name kasunsamarasinghe.com;

    ssl_certificate     /etc/letsencrypt/live/kasunsamarasinghe.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/kasunsamarasinghe.com/privkey.pem;

    root /var/www/kasunsamarasinghe.com;
    index index.html;

    # Send www to the main address (one copy of every page for Google)
    if ($host = www.kasunsamarasinghe.com) { return 301 https://kasunsamarasinghe.com$request_uri; }

    # Try file, then folder/index, then 404
    location / {
        try_files $uri $uri/ =404;
    }

    # Long cache on static assets — bust with ?v= when you update CSS/JS
    location ~* \.(css|js|png|jpe?g|svg|webp|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Short cache on HTML so updates propagate
    location ~* \.html$ {
        expires 5m;
        add_header Cache-Control "public, must-revalidate";
    }

    # Gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;
    gzip_min_length 256;
}
```

Because CSS/JS are cached for a year, every page loads them with a version
stamp (`style.css?v=20261130c`). Bump it on every page whenever those files change.

## Search Console: www duplicates

Check from 8 Dec 2026: the live server answers on **both**
`https://kasunsamarasinghe.com/` and `https://www.kasunsamarasinghe.com/` with
the same pages (no redirect), so Google finds every page twice. Every page's
canonical tag points to the non-www address, so the www copies are listed as
"Alternate page with proper canonical tag" (not an error), but Google indexed
`www.../software-bim360.html` instead of the sitemap address. One line fixes it:

1. Find the site's nginx file:
   ```bash
   sudo grep -rln "kasunsamarasinghe" /etc/nginx/sites-enabled/
   ```
2. Open it (`sudo nano <that file>`), find the `server {` block that has
   `listen 443`, and add this as the first line inside it:
   ```nginx
   if ($host = www.kasunsamarasinghe.com) { return 301 https://kasunsamarasinghe.com$request_uri; }
   ```
3. Test, and reload only if the test says "successful":
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. Check: `curl -sI https://www.kasunsamarasinghe.com/pricing.html` must show
   `301` and `location: https://kasunsamarasinghe.com/pricing.html`.

After this, use `https://kasunsamarasinghe.com/privacy/` (no www) as the
Facebook app's Privacy Policy URL, and
`https://kasunsamarasinghe.com/privacy/#data-deletion` for data deletion.

## After deploying

1. Open https://kasunsamarasinghe.com/ in a private window and click through
   Home, Services, Lectures, Pricing, Blog, and one service page.
2. Google Search Console: verify the domain, submit
   `https://kasunsamarasinghe.com/sitemap.xml`, and request indexing for the
   new service pages (EC2/prestressed/EC3 lectures, design & drawing review,
   structural drawings) and the HEC-HMS / HEC-RAS guides.
3. Bing Webmaster Tools: import the site from Search Console (Bing also feeds
   ChatGPT and Copilot search).

## First-time server setup only

1. Point the DNS A record for `kasunsamarasinghe.com` to your server IP.
2. Get an HTTPS certificate via Let's Encrypt:
   ```bash
   sudo certbot --nginx -d kasunsamarasinghe.com -d www.kasunsamarasinghe.com
   ```

## If pages load slowly or some images/fonts don't load

A test on 30 Nov 2026 (after V4 went live) found that **every file is on the
server and served with the right type**, but downloads from the server stall
part-way (a 120 KB image stopped at 65-98 KB; a 27 KB font took 19 s), HTTPS
handshakes took up to 6 s, and only HTTP/1.1 is enabled. That is a server or
network problem, not a website problem. Work through these on the server:

1. **Is nginx throttling?**
   ```bash
   sudo nginx -T | grep -nE "limit_rate|limit_conn|limit_req|sendfile|http2|gzip"
   ```
   Remove any `limit_rate` / `limit_conn` lines you did not add on purpose.
2. **Is it the network path (common cause of stalls at ~64 KB)?** Enable MTU
   probing, which is safe and often fixes it:
   ```bash
   echo "net.ipv4.tcp_mtu_probing = 1" | sudo tee /etc/sysctl.d/99-mtu.conf
   sudo sysctl --system
   ```
3. **Is the server overloaded or out of memory?** `uptime`, `free -h`, `top`.
4. **Is a firewall rate-limiting?** `sudo ufw status verbose` (look for `LIMIT`),
   `sudo fail2ban-client status`.
5. **Turn on HTTP/2** so a browser fetches everything over one connection
   (nginx 1.24): change `listen 443 ssl;` to `listen 443 ssl http2;`, then
   `sudo nginx -t && sudo systemctl reload nginx`.
6. **Make sure `www.kasunsamarasinghe.com` works**: its DNS points at the server,
   so include it in the certificate (`sudo certbot --nginx -d kasunsamarasinghe.com
   -d www.kasunsamarasinghe.com`) and redirect it to the main domain.

**Easiest long-term fix:** put the site behind Cloudflare's free plan (change the
domain's nameservers to Cloudflare, proxy the A records). Visitors then get the
images, CSS and fonts from Cloudflare's nearby servers over HTTP/2/3, and the
VPS only serves each file occasionally.