# Portfolio website V3 — working notes

Kasun Samarasinghe's portfolio website (structural engineer & BIM specialist), live at https://kasunsamarasinghe.com/. This folder is the working copy: plain static HTML/CSS/JS with no build step for the site itself.

Created on 29 November 2026 from `D:\Other\Portfolio Website New\Website V2.2` (commit `f958035`). Continue all portfolio work here; the old folder is kept only as history.

## Run it locally

- In Claude Code: start the preview named **portfolio** (`.claude/launch.json`) → http://localhost:8080/
- By hand: `python -m http.server 8080` in this folder, then open http://localhost:8080/
- Port 8080 is sometimes taken by another app on this PC; if so, use another port (e.g. 8091).

## Git and GitHub

- Remote: https://github.com/kasungarsha2000-cyber/portfolio- (private). `main` is the default branch and matches the site as it stands.
- Other branches on GitHub: `feature/ec2-design-guide`, `feature/ec2-design-studio` (history of the old embedded calculator).
- Commit on a feature branch and fast-forward `main` when the owner agrees. Push only when the owner says so.

## Deploying to the live server

- `DEPLOY.md` explains it: rsync to the Ubuntu/nginx server, excluding everything in `.deployignore` (docs, ec2-app source, `.claude/`, this file…).
- The live site has **not** been updated with the November 2026 changes below — deploying is still to do.
- nginx caches `.css` and `.js` for a year (`immutable`). Whenever you change `style.css` or `main.js`, bump the `?v=` on **every** page that loads it. Current values: `style.css?v=20261019`, `main.js?v=20261128` (16 pages load main.js; blog and software pages don't).

## How the site is put together

- Pages: `index.html` (home), `services.html`, `pricing.html`, `blog.html` + `blog-*.html`, `service-*.html` (one per service, template: `service-structural-design.html` + `service-detail.css`), `software-*.html`.
- `main.js`: navigation, the WhatsApp quote popup (`ensureQuotePopup()`, `openQuotePopup(name)`), per-service popup questions (`SERVICE_FIELDS`), the contact form (`sendContactForm()`), and the Email button (`emailTargets()`, `openEmail()`).
- `index.html` has its **own hard-coded quote popup**, so popup changes must be made there as well as in `main.js`.
- Brand: green `#22c55e`, Plus Jakarta Sans. Logo files in `images/logo/` must never be altered (`docs/brand/README.md`).
- Images: free Unsplash photos; `download_images.py` records each source. Service photos are 16:10.

## Services (11 + custom inquiry)

BIM Architectural, BIM Structural, BIM MEP, Clash Detection, BIM Coordination, Structural Design (SAP2000 & SpaceGass), Eurocode Design, Australian Standards, **Structural Consultation**, **EC2 & EC3 Lectures and Tutoring**, **SAP2000 Structural Design Tutoring** (the last three added 28 Nov 2026, $30 USD/hour).

To add or rename a service, touch all of these: its `service-*.html` page; the card and the JSON-LD list in `services.html`; the price card in `pricing.html`; the `services` list, short label and `SERVICE_FIELDS` entry in `main.js`; the hard-coded popup buttons, the contact-form picker and the "View All N Services" button in `index.html`; `sitemap.xml`. Use the exact same service name everywhere — the popup preselects by exact name.

## Contact

- Quotes go through WhatsApp (+94 71 017 6775) — the quote popup, the contact form and the service pages.
- The **Email Me** button lives only in the home page contact section. The address is split across `data-u` / `data-d` on the button and joined only on click (phones → `mailto:`, computers → Gmail compose), so it never shows as text on the page. Keep it that way.

## Owner's decisions (keep unless told otherwise)

- Base rate is $30 USD per hour for every service.
- "Free initial consultation" stays on the pricing page and service pages (the first short chat is free).
- The Tools page and the EC2 banner on the home page were removed (Nov 2026). The old embedded calculator page `ec2-rc-design-guide.html` (+ `ec2-design/`, `ec2-app/`) is kept but unlinked; it is still listed in `sitemap.xml`.
- The Eurocode calculator now lives as its own website in `D:\Other\EurocodeCalculator`.
- Eurocode standards and their PDFs are copyrighted and private — never put them in this folder or on the server.

## Open items

- Deploy the November 2026 changes to the live server.
- Group tutoring reads as a flat $30/hour for the whole group — confirm the intended group pricing or reword.
- The three newest service photos (`images/service-structural-consultation.*`, `service-eurocode-tutoring.*`, `service-sap2000-tutoring.*`) are 73–163 KB, heavier than the others; could be re-encoded to 960×600.
- `sitemap.xml` `lastmod` for the home, services and pricing pages is still 2026-08-04.
- The home page `hasOfferCatalog` JSON-LD lists only 6 services.
- The owner plans "major changes" to the portfolio next.
