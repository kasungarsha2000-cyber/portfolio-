# Portfolio website V3 — working notes

Kasun Samarasinghe's portfolio website (structural engineer & BIM specialist), live at https://kasunsamarasinghe.com/. This folder is the working copy: plain static HTML/CSS/JS with no build step for the site itself.

Created on 29 November 2026 from `D:\Other\Portfolio Website New\Website V2.2` (commit `f958035`). Continue all portfolio work here; the old folder is kept only as history.

## Run it locally

- In Claude Code: start the preview named **portfolio** (`.claude/launch.json`) → http://localhost:8080/. It runs `.claude/serve_nocache.py`, which sends no-cache headers so the browser always shows your latest edits.
- By hand: `python -m http.server 8080` in this folder, then open http://localhost:8080/
- Port 8080 is sometimes taken by another app on this PC; if so, use another port (e.g. 8091).

## Git and GitHub

- Remote: https://github.com/kasungarsha2000-cyber/portfolio- (private). `main` is the default branch and matches the site as it stands.
- Other branches on GitHub: `feature/ec2-design-guide`, `feature/ec2-design-studio` (history of the old embedded calculator).
- Commit on a feature branch and fast-forward `main` when the owner agrees. Push only when the owner says so.

## Deploying to the live server

- `DEPLOY.md` explains it: upload the zip built into `release/` (only files the pages use), or rsync to the Ubuntu/nginx server, excluding everything in `.deployignore` (docs, ec2-app source, `.claude/`, this file…).
- Release V4 went live on 30 Nov 2026 (nginx 1.24, Ubuntu). Later fixes ship in a rebuilt `release/V4.zip`.
- nginx caches `.css` and `.js` for a year (`immutable`). Whenever you change `style.css`, `main.js`, `service-detail.css` or `blog.css`, bump the `?v=` on **every** page that loads it. Current values: `style.css` at `?v=20261203a`; `service-detail.css`, `blog.css` at `?v=20261130c`; `main.js` at `?v=20261130e` (blog and software pages load only `blog.css`, no `main.js`).
- When testing locally in an automated browser, use a fresh browser context: a cached `?v=` copy can hide your latest CSS.

## How the site is put together

- Pages: `index.html` (home), `services.html`, `pricing.html`, `blog.html` + `blog-*.html`, `service-*.html` (one per service, template: `service-structural-design-review.html` + `service-detail.css`; hero = text left, 16:10 photo right), `software-*.html`, and `privacy/index.html`.
- Privacy Policy (added 3 Dec 2026): `privacy/index.html`, served at `/privacy/` (nginx redirects `/privacy` there by itself; it uses root-absolute `/…` paths). Every page links to it from the footer's bottom line (`.footer-bottom` on main pages, inside the `.blog-footer` span on blog/software pages). It is the Privacy Policy URL for the Facebook app **KS Content Publisher**; `#data-deletion` is the app's data deletion instructions URL, so keep that id. Describe only what the code really does; update the page and its "Last updated" date whenever data handling changes (new form, analytics, embed, cookie…).
- Main nav on every page: Home, Services, **Lectures** (`service-eurocode-tutoring.html`, the lectures hub), Pricing, Blog, Contact. The footer has a "Lectures & Reviews" column; blog/software pages have a matching `blog-footer-links` row.
- Home page: a "Why work with me" section (`#why-me`, after About) lists only real credentials and the site's existing commitments. Add testimonials there only when the owner supplies real ones with permission; never invent reviews.
- Home page: a "Featured Services" section (`#lectures-reviews`) right under the hero highlights the lectures, design review, structural design and drawings.
- Internal links to the home page use `/` (and `/#contact`, `/#faq`…), never `index.html` or the `www.` address, so Google sees only the canonical URLs. The live server also answers on `www.` with the same pages (8 Dec 2026); `DEPLOY.md` → "Search Console: www duplicates" has the one-line nginx fix.
- SEO: every service page has Service/Course + BreadcrumbList + FAQPage JSON-LD (FAQ text must match the visible FAQ), `og:image` = its own photo, title under ~65 characters. The home page has one `@graph` (Person, WebSite, ProfessionalService with all services, FAQPage). `sitemap.xml` lists every page.
- `main.js`: navigation, the WhatsApp quote popup (`ensureQuotePopup()`, `openQuotePopup(name)`), per-service popup questions (`SERVICE_FIELDS`), the contact form (`sendContactForm()`), and the Email button (`emailTargets()`, `openEmail()`).
- `index.html` has its **own hard-coded quote popup**, so popup changes must be made there as well as in `main.js`.
- Favicons: root `favicon.ico` (16/32/48 px, built from `images/logo/ks-icon-512.png`), `images/icons/ks-icon-192.png`, `images/logo/ks-favicon.svg`, and a root `apple-touch-icon.png`. Google needs a favicon that is a multiple of 48 px; the release zip always includes these plus the legacy `images/logo.png` and `images/ks-logo.svg`.
- Brand: green `#22c55e`, Plus Jakarta Sans (self-hosted in `fonts/` with Bebas Neue; no Google Fonts requests; `@font-face` rules at the top of `style.css` and `blog.css`, plus metric-matched fallback faces that prevent layout shift). Logo files in `images/logo/` must never be altered (`docs/brand/README.md`).
- Images: free Unsplash photos; `download_images.py` records each source. Service photos are 16:10.
- Home "software" section: 8 cards (no skill percentages, by owner request) linking to `software-*.html`, including `software-hec-hms.html` and `software-hec-ras.html`. HEC publishes no product logos, so those two cards use a typographic panel, not a logo.
- Software logos in `images/logos/` are the official marks (Revit/AutoCAD lockups and Autodesk wordmark from Wikimedia Commons, SAP2000 from csiamerica.com, SPACE GASS from spacegass.com). Do not replace them with drawn imitations.

## Services (16 + custom inquiry)

BIM Architectural, BIM Structural, BIM MEP, Clash Detection, BIM Coordination, Structural Design (SAP2000 & SpaceGass), Eurocode Design, Australian Standards, Structural Consultation, EC2 & EC3 Lectures and Tutoring (the lectures hub), SAP2000 Structural Design Tutoring, and — added 30 Nov 2026 and highlighted as "Featured" — **EC2 Reinforced Concrete Design Lectures**, **Prestressed Concrete Design Lectures**, **EC3 Steel Design Lectures**, **Structural Design & Drawing Review**, **Structural Design Drawings** (all $30 USD/hour).

To add or rename a service, touch all of these: its `service-*.html` page; the card and the JSON-LD list in `services.html`; the price card in `pricing.html`; the `services` list, short label and `SERVICE_FIELDS` entry in `main.js`; the hard-coded popup buttons, the contact-form picker and the "View All N Services" button in `index.html`; `sitemap.xml`. Use the exact same service name everywhere — the popup preselects by exact name.

## Contact

- Quotes go through WhatsApp (+94 77 310 8277) — the quote popup, the contact form and the service pages.
- The **Email Me** button lives only in the home page contact section. The address is split across `data-u` / `data-d` on the button and joined only on click (phones → `mailto:`, computers → Gmail compose), so it never shows as text on the page. Keep it that way. The privacy page uses the same split address behind "Show email address" buttons (its own inline `revealEmail()`).

## Owner's decisions (keep unless told otherwise)

- Base rate is $30 USD per hour for every service.
- "Free initial consultation" stays on the pricing page and service pages (the first short chat is free).
- The Tools page and the EC2 banner on the home page were removed (Nov 2026). The old embedded calculator page `ec2-rc-design-guide.html` and its built `ec2-design/` assets were deleted on 30 Nov 2026 at the owner's request. Since 8 Dec 2026 `ec2-rc-design-guide.html` is only a meta-refresh forward to `service-ec2-concrete-design-lectures.html` (Google still listed the old address with ~94 impressions); keep it out of `sitemap.xml`. Only the unused `ec2-app/` source remains in the repo, and it is never deployed.
- The Eurocode calculator now lives as its own website in `D:\Other\EurocodeCalculator`.
- Eurocode standards and their PDFs are copyrighted and private — never put them in this folder or on the server.

## Open items

- Deploy the November 2026 changes to the live server.
- Group tutoring reads as a flat $30/hour for the whole group — confirm the intended group pricing or reword.
- After deploying: verify the domain in Google Search Console, submit `sitemap.xml`, and request indexing for the five new service pages.
- nginx: make sure gzip/brotli is on for HTML, CSS, JS and SVG (Lighthouse flagged uncompressed text locally; check on the live server).
- Blog and software page titles/descriptions are often longer than Google shows (70+/165+ characters); trim when those pages are next edited.
- The owner plans "major changes" to the portfolio next.
