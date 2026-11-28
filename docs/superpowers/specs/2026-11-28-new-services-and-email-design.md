# New services and an Email button: design

Date: 28 November 2026. Approved by the owner on the same day.

## Intent

Kasun is adding teaching and advisory work to the portfolio: structural consultations, EC2 and EC3 lectures and tutoring, and SAP2000 structural design tutoring. Clients should also be able to email him from the contact section without his address being shown.

## Goals

- Three new services, built exactly like the existing eight: a card on `services.html` and a detail page each.
- Each new service is priced at **$30 USD per hour**, the site's existing base rate.
- An **Email Me** button in the home page contact section that opens the visitor's mail app with Kasun's address in "To".

## Non-goals

- No change to the site's look. New pieces reuse existing classes and layouts.
- Quotes stay on WhatsApp. No email option in the quote popup, on service pages or in the footer.
- The home page's three featured service cards stay as they are.

## Anti-goals

- The email address must never be visible on the page.
- No invented prices other than $30 per hour.

## Approaches

1. **Full pattern (chosen):** card, detail page, pricing card, quote popup entry, contact form button, sitemap entry. It matches how every current service works, so nothing looks half-built.
2. **Cards only:** cards that open the quote popup, like "Custom Inquiry". It's quicker, but it's the only service without a page and gives search engines nothing to index.

## The services

| Service | Page | Card badge | Tags |
|---|---|---|---|
| Structural Consultation | `service-structural-consultation.html` | Design Review & Advice | Design Review, Second Opinion, Eurocode |
| EC2 & EC3 Lectures and Tutoring | `service-eurocode-tutoring.html` | Eurocode 2 & 3 Teaching | EC2, EC3, Online |
| SAP2000 Structural Design Tutoring | `service-sap2000-tutoring.html` | Hands-on SAP2000 Training | SAP2000, FEA, Online |

- **Audience (Claude's call):** university students and graduate engineers for the tutoring. Lectures are one-to-one or for groups, taught online by video call. Consultations are for clients who need design reviews, second opinions or scheme advice.
- **Detail pages** copy `service-structural-design.html`: the hero, What You Get, How I Work, When You Need This, Software & Standards, FAQ, the sidebar with the price ("$30 USD per hour"), Get a Quote and WhatsApp buttons, Related Services, the dock and the footer.
- **Photos** are free Unsplash images, cropped to 16:10 at 1200 px and saved as `.jpg` + `.webp` in `images/`, as `download_images.py` does.

## Where the services are wired in

- `services.html`: three cards before Custom Inquiry, and three entries in the JSON-LD list.
- `pricing.html`: three price cards before Custom / Full Project Package, showing "$30 / hour".
- `main.js`: three entries in the quote popup service list, with short labels.
- `index.html`: "Consultation" and "Tutoring" buttons in the contact form picker. "View All 8 Services" becomes "View All 11 Services".
- `sitemap.xml`: three URLs.

## Email button

- One new `ci-card` in the home page contact info column, after Response Time: ✉️ **Email** / "Prefer email? Write to me directly." / an **Email Me →** button.
- The address is built in `main.js` from its user and domain parts held in `data-` attributes. It never appears as text.
- **Phones** get a `mailto:` link, which opens their default mail app (Gmail on most Android phones). **Computers** get Gmail's compose page in a new tab, since many have no mail app set up.
- "To" is prefilled with the address and "Subject" with "Website enquiry".

## Left to the builder

The page copy, the icons (inline SVG in the existing style) and the exact Unsplash photos.
