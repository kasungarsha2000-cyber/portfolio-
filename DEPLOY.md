# Deploying kasunsamarasinghe.com to a Linux server

The site is 100% static HTML/CSS/JS — no server-side rendering. Any Linux
web server (nginx, Apache, Caddy) can serve it.

## What ships to the server

Everything in this folder **except** the paths listed in `.deployignore`:

- 41 `*.html` pages: home, services, pricing, blog, 16 service pages,
  13 blog articles and 8 software guides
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
3. **One-time cleanup for this release (V4):** the old Eurocode calculator page
   was removed from the site. Delete it from the server and redirect its old
   address (it is indexed by Google) to the lectures page:
   ```bash
   sudo rm -f  /var/www/kasunsamarasinghe.com/ec2-rc-design-guide.html
   sudo rm -rf /var/www/kasunsamarasinghe.com/ec2-design
   ```
   Then add this line inside the `server { listen 443 ... }` block (see below),
   above the `location /` block, and reload nginx:
   ```nginx
   location = /ec2-rc-design-guide.html { return 301 /service-eurocode-tutoring.html; }
   ```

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

    # The old Eurocode calculator page was removed (Nov 2026)
    location = /ec2-rc-design-guide.html { return 301 /service-eurocode-tutoring.html; }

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
