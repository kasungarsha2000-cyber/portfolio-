# Deploying kasunsamarasinghe.com to a Linux server

The site is 100% static HTML/CSS/JS — no server-side rendering. Any Linux
web server (nginx, Apache, Caddy) can serve it.

## What ships to the server

Everything in this folder **except** the paths listed in `.deployignore`.
That means:

- All `*.html` pages (index, services, pricing, blog, 9 service detail pages, 3 blog articles)
- `style.css`, `blog.css`, `service-detail.css`, `main.js`
- `images/` folder
- `sitemap.xml`, `robots.txt`

## Recommended: rsync

The simplest, fastest way. From this folder:

```bash
rsync -avz --delete --exclude-from='.deployignore' ./ \
  user@server:/var/www/kasunsamarasinghe.com/
```

- `-a` archive mode (preserves timestamps, permissions)
- `-v` verbose
- `-z` compress in transit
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

    # Try file, then folder/index, then 404
    location / {
        try_files $uri $uri/ =404;
    }

    # Long cache on static assets — bust with ?v= when you update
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

## After the first deploy

1. Point the DNS A record for `kasunsamarasinghe.com` to your server IP.
2. Get an HTTPS cert via Let's Encrypt:
   ```bash
   sudo certbot --nginx -d kasunsamarasinghe.com -d www.kasunsamarasinghe.com
   ```
3. Submit `https://kasunsamarasinghe.com/sitemap.xml` to Google Search Console.
