# New Services and Contact Email Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add three $30/hour services (Structural Consultation, EC2 & EC3 Lectures and Tutoring, SAP2000 Structural Design Tutoring) to the portfolio, and an Email Me button in the home page contact section.

**Architecture:** This is a static HTML/CSS/JS site with no build step. The new services copy the existing patterns: `svc-card-v2` cards, detail pages cloned from `service-structural-design.html`, `svc-price-card` cards, and the quote popup list in `main.js`. The email button is a `ci-card` in `index.html`. A click handler in `main.js` builds the address from two data attributes and opens either `mailto:` or Gmail's compose page.

**Tech Stack:** Plain HTML, `style.css` and `service-detail.css`, vanilla JS (`main.js`), Python `http.server` for local preview (`.claude/launch.json` → "portfolio", port 8080).

**Spec:** `docs/superpowers/specs/2026-11-28-new-services-and-email-design.md`

## Global Constraints

- Price for all three services: **$30 USD per hour**. Show no other price.
- No new CSS files and no visual redesign. Reuse existing classes. Inline styles only where the existing markup already uses them.
- The owner's email address never appears as visible text, and the agent never writes it into a file (a privacy hook blocks that). The button ships with the placeholders `data-u="EMAIL-NAME" data-d="EMAIL-DOMAIN"`. The owner swaps in the real values with one command given to them at handoff.
- Quotes stay on WhatsApp. The email button exists only in `index.html#contact`.
- Exact service names, used everywhere, including the `openQuotePopup()` arguments and popup `data-service`: `Structural Consultation`, `EC2 & EC3 Lectures and Tutoring`, `SAP2000 Structural Design Tutoring`.
- Card badges: "Design Review & Advice", "Eurocode 2 & 3 Teaching", "Hands-on SAP2000 Training". Tags: Design Review / Second Opinion / Eurocode; EC2 / EC3 / Online; SAP2000 / FEA / Online.
- `style.css` is cached for a year by nginx, so bump `?v=` on every page if `style.css` changes. This plan does not change it.

## Review Focus

1. **Quote preselection:** `openQuotePopup('<new service name>')` must highlight the matching popup button. A name mismatch silently selects nothing. Test in Task 3.
2. **Phone widths (375 px):** the 12-card services grid, the 12-card pricing grid, the contact picker with 6 buttons + Other, and the new email card must not overflow sideways. Test in Task 5.
3. **Email never visible:** after load, the email card's visible text and the button's `href` contain no `@`. Test in Task 4.
4. **Device routing:** a phone user agent gets `mailto:<u>@<d>?subject=Website%20enquiry`. A desktop gets `https://mail.google.com/mail/?view=cm&fs=1&to=<u>%40<d>&su=Website%20enquiry` in a new tab. Test in Task 4 with the placeholders.
5. **Broken links:** every new page, image and related-service link returns 200. Test in Task 5.

---

### Task 1: Stock images

**Files:**
- Create: `images/service-structural-consultation.jpg|.webp`, `images/service-eurocode-tutoring.jpg|.webp`, `images/service-sap2000-tutoring.jpg|.webp`
- Modify: `download_images.py` (`IMAGE_MAP`, three entries recording the sources)

**Interfaces:**
- Produces: the six image paths, each 1200×750 (16:10), like the existing `images/service-*` files.

- [ ] **Step 1: Pick three Unsplash photos** (free licence, `images.unsplash.com` IDs) that aren't already in `download_images.py`:
  - **Consultation:** engineers reviewing structural drawings together.
  - **Eurocode tutoring:** a lecture or whiteboard teaching scene with an engineering feel.
  - **SAP2000 tutoring:** a laptop with engineering or analysis software, or an online tutoring setup.
- [ ] **Step 2: Download each photo as both formats** through Unsplash's resizer (Pillow is not installed): `?auto=format&fit=crop&w=1200&h=750&q=80&fm=jpg` and `&fm=webp`.
- [ ] **Step 3: Verify.** Each .jpg is 1200×750 (read with `System.Drawing`), each .webp starts with `RIFF....WEBP`, and every file is 15–200 KB.

### Task 2: Three service detail pages

**Files:**
- Create: `service-structural-consultation.html`, `service-eurocode-tutoring.html`, `service-sap2000-tutoring.html` (each cloned from `service-structural-design.html`)

**Interfaces:**
- Produces: the three page URLs, linked from Task 3.

- [ ] **Step 1: Write each page.** Keep the template's head, nav, mobile nav, dock (Services active) and footer. Change these parts:
  - **Head:** `<title>`, description, keywords, canonical and the og/twitter tags.
  - **JSON-LD `Service`:** priced with `"priceSpecification":{"@type":"UnitPriceSpecification","priceCurrency":"USD","price":"30","unitText":"HOUR"}`.
  - **Hero:** breadcrumb, icon, h1, lead and tags.
  - **Content:** an intro, What You Get, How I Work (5 steps), When You Need This, Software & Standards, and 3 FAQs.
  - **Audience:** tutoring is for university students and graduate engineers, taught online by video call, one-to-one or in groups. Consultations cover design reviews, second opinions and scheme advice.
  - **Sidebar:** the price reads `$30 <small>USD / hour</small>`. Get a Quote calls `openQuotePopup('<exact name>')`. The WhatsApp text is "Hi Kasun, I would like to book <service>."
  - **Related Services:**
    - Consultation → Structural Design, Eurocode Design, EC2 & EC3 Tutoring.
    - Eurocode Tutoring → SAP2000 Tutoring, Eurocode Design, Structural Consultation.
    - SAP2000 Tutoring → EC2 & EC3 Tutoring, Structural Design, Structural Consultation.
- [ ] **Step 2: Verify in the preview.** Each page returns 200, has no console errors, and its sidebar reads "$30 USD / hour".
- [ ] **Step 3: Commit:** `feat(services): add consultation, Eurocode tutoring and SAP2000 tutoring pages`

### Task 3: Wire the services into the site

**Files:**
- Modify: `services.html`: JSON-LD list positions 9–11, and 3 `svc-card-v2` cards (with the Task 1 `.webp` images) before Custom Inquiry.
- Modify: `pricing.html`: 3 `svc-price-card` before `svc-price-custom`, with `svc-price-from` = `<strong>$30</strong> / hour`.
- Modify: `main.js` `ensureQuotePopup()`: add the 3 names to `services`, with short labels `Consultation`, `EC2/EC3 Tutoring`, `SAP2000 Tutoring`.
- Modify: `index.html`: add `Consultation` and `Tutoring` buttons to the contact `cf-picker` before Other. "View All 8 Services" → "View All 11 Services".
- Modify: `sitemap.xml`: 3 `<url>` entries after `service-australian-standards.html`, lastmod 2026-11-28, priority matching the sibling service pages.

- [ ] **Step 1: Make the edits above.** Each card's Get a Quote calls `openQuotePopup('<exact name>')`.
- [ ] **Step 2: Verify popup preselection on `services.html`.** For each new name, after `openQuotePopup(name)`, `document.querySelector('.pop-btn.on').dataset.service === name`. Also re-check Get a Quote on each Task 2 page.
- [ ] **Step 3: Verify counts.** 12 `.svc-card-v2` on services, 12 `.svc-price-card` on pricing, 7 `.cfp-btn` in the index picker, and 3 new URLs in `sitemap.xml`.
- [ ] **Step 4: Commit:** `feat(services): list the new services on services, pricing, popup, contact form and sitemap`

### Task 4: Email Me button in the contact section

**Files:**
- Modify: `index.html`: a new `ci-card` after the Response Time card in `.contact-info`.
- Modify: `main.js`: add `openEmail(el)` and `emailTargets(u, d, isPhone)`.

**Interfaces:**
- Produces: `emailTargets(u: string, d: string, isPhone: boolean): string`, which returns the URL to open. Produces `openEmail(el: HTMLElement): void`, which reads `el.dataset.u` and `el.dataset.d`, then navigates (phone) or opens a new tab (desktop).

- [ ] **Step 1: Add the card.**
  - Content: icon `✉️`, title `Email`, text "Prefer email? Write to me directly."
  - Button: `<a href="#contact" class="btn-green-sm" data-u="EMAIL-NAME" data-d="EMAIL-DOMAIN" onclick="openEmail(this); return false;">Email Me →</a>`.
  - Spacing: use existing classes, or a small inline `margin-top` as the existing markup does.
- [ ] **Step 2: Implement the functions.**
  - A phone is `navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)`.
  - Phone: `location.href = emailTargets(...)`. Desktop: `window.open(emailTargets(...), '_blank', 'noopener')`.
  - The `href` is never rewritten.
- [ ] **Step 3: Verify in the preview.**
  - `emailTargets('EMAIL-NAME','EMAIL-DOMAIN',true) === 'mailto:EMAIL-NAME@EMAIL-DOMAIN?subject=Website%20enquiry'`.
  - `emailTargets('EMAIL-NAME','EMAIL-DOMAIN',false) === 'https://mail.google.com/mail/?view=cm&fs=1&to=EMAIL-NAME%40EMAIL-DOMAIN&su=Website%20enquiry'`.
  - With `window.open` stubbed on desktop, a click records the desktop URL.
  - The card's `innerText` has no `@`, and `getAttribute('href') === '#contact'`.
- [ ] **Step 4: Commit:** `feat(contact): Email Me button that opens Gmail or the phone's mail app`

### Task 5: Whole-site check, owner fills the address, push

- [ ] **Step 1: Check links.** Every local `href`/`src` in the new pages, `services.html`, `pricing.html` and `index.html` fetches with status 200.
- [ ] **Step 2: Check phone width.** At 375×812 on `services.html`, `pricing.html`, `index.html#contact` and each new page, `document.documentElement.scrollWidth <= 375`, and screenshots look intact.
- [ ] **Step 3: Owner fills in the address.** Give the owner a one-line PowerShell command that replaces `EMAIL-NAME` and `EMAIL-DOMAIN` in `index.html` with their values. They run it themselves.
- [ ] **Step 4: Confirm the swap.** `Select-String -Path index.html -Pattern 'EMAIL-NAME|EMAIL-DOMAIN'` finds nothing. Clicking Email Me on desktop opens Gmail compose with the owner's address.
- [ ] **Step 5: Commit and push:** `git push origin main`. Expected: `main -> main`, with local and origin in sync.
