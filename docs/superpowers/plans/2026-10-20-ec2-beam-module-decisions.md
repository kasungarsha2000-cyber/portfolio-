# EC2 RC Design Studio — beam module: decisions and checks

Date: 2026-10-20. Builds on the spec `docs/superpowers/specs/2026-10-20-ec2-beam-module-design.md` and the plan `docs/superpowers/plans/2026-10-20-ec2-beam-module.md`. The equations used are in `../standards/VERIFIED-EQUATIONS.md`, section "Beam module — verified 2026-10-20".

Each decision says what was decided, why, and what it costs if it is wrong.

## Engine

| Decision | Why | Cost if wrong |
|---|---|---|
| Self-weight of a T or L beam counts only the web below the flange. | The flange is the slab, whose weight the student puts in g_k. The step note says so. | The flange weight is left out if the student forgets the slab in g_k. |
| l₀ for spans comes from the number of restrained ends (none: l, one: 0.85 l, two: 0.7 l). Over supports: 0.15(l₁ + l₂) at interior supports, l₃ + 0.15 l₂ at a cantilever support, 0.3 l at a fixed end. | Figure 5.2 covers continuous beams only. A fixed end acts like continuity into an equal span. | Support b_eff, which only affects k_c and the top-bar spread note. |
| Bar choice: one layer whenever any diameter fits. Take the lightest A_s,prov, then the fewest bars within 5 % of it. The inner layer has at least two bars. | Gives practical arrangements (4H20 rather than 6H16 packed at the minimum gap). | Slightly heavier steel. |
| The area aimed at only grows while bars and d are iterated. | Found by a 384-beam sweep: 4H12 at d = 566 and 2H16 at d = 564 flipped, ending 0.8 mm² short. | None. |
| θ comes from V_Ed at the face (struts); A_sw/s from V_Ed at d. | The spec places V_Rd,max at the face and the links at d (6.2.1(8)). | None (conservative). |
| Link legs are spaced evenly between the outer legs for the s_t and 150 mm checks. Legs are 2 or 4. The link is the first of H8, H10, H12 giving s ≥ 100 mm, otherwise the widest s ≥ 75 mm. | Simple and checkable. | Leg count on very wide webs. |
| 6.5 is shown as a check, but cannot govern after 6.9 with z = 0.9d. | V_Rd,max at cot θ = 1 is 0.9 × the 6.5 limit. | None. |
| Sri Lanka β₁ cites NA clause 9.2.1.3(1) as printed. β₂ is read as β₂ although the NA prints "β1". | The NA table's own labels. | Citation label only. |
| Flange in tension over a support: F_cr from a linear stress f_ct,eff at the top to 0 at the gross centroid, with A_ct = b_eff·min(h_f, y). The web part is ignored in that case. | 7.3.2(2) lets the parts be treated separately. The flange part is the main one. | A_s,min over supports slightly low when y > h_f. |
| Sri Lanka load arrangement option (c) is not used for beams; the default is (b). | Option (c) is for slabs (bay area, kN/m² limits). | One fewer option. |
| c_nom is to the links, raised to φ + Δc_dev − φ_w when the main bars need more. Bar and link sizes are iterated until they settle, and the bar size used for the cover only grows. | Prevents an H25/H32 cycle. The cover note says when c_nom was set for a larger bar tried. | A few mm of extra cover in rare cases. |
| One bottom arrangement runs through all spans (no curtailment), sized for the worst span and for compression steel at supports. Top bars are sized per support. Full-length top bars are hangers 2H12, span compression bars or reversal steel, whichever is largest. | The spec leaves curtailment out of scope. | Steel not optimised per span. |
| Where the hogging envelope covers a whole span, the top bars run through that span. | Found in the elevation check: lengths of 10 750 mm on 7 m spans under pattern loading. | None. |
| Serviceability raises A_s in 12 % steps (up to 12 times) until l/d and crack control pass. | Same approach as the slab bar search. | A little extra steel. |
| Links are uniform within a span, set by the worse end. Spacing is cut to 15φ of the compression bars where the span is doubly reinforced. | No link zoning in scope. | More links than needed at mid-span. |
| A_s,min (9.1N) uses b_t = b_w for both faces. A_s,max uses A_c = b_w h. Creep h₀ = b_w h/(b_w + h). | Conservative and simple. | Conservative. |
| End anchorage F_Ed = V_Ed a_l/z, checked against t − c_nom. Shown as CHECK, not FAIL, when straight bars do not fit. | Bending the bars down is the normal fix. | The student must bend the bars. |
| The 0.04 A_c maximum is checked in the limits group, against the steel provided. | It is a detailing rule and needs A_s,prov. | None. |

## Drawings, 3D, UI and PDF

- **Drawings:**
  - Cross-sections are drawn to scale. Wide flanges are shown broken; over a support the flange is shown in tension.
  - The flange-width figure follows Figure 5.3.
  - The truss sketch shows θ, z and s.
  - The elevation shows the links of each span.
  - Diagrams, stress blocks and cracked sections print kN and kNm for beams.
- **3D:**
  - The web and the flange are separate see-through boxes. Every link is drawn.
  - The default view is flatter for beams, so the slender member fills the picture. Labels are spread along the first span and the ends.
- **UI:**
  - Slab and beam keep their own inputs. The member is remembered (`ec2-design-studio:member`).
  - The beam inputs take loads per metre run. The use category sets ψ only.
  - The β₁ and β₂ fields appear in the Other National Annex panel.
- **PDF:**
  - Member-specific cover, inputs, scope list and method text.
  - File name `EC2-Beam-<project>-<date>.pdf`.
  - NDP values are printed with subscripts on screen and in the PDF; this also fixes the slab's v_min badge.
- **Fixes to existing behaviour, found while checking:**
  - A visually hidden "Coming" label in the member tiles widened the page on phones; the tiles are now `position: relative`.

## Checks run

- `npx vitest run`: 556 tests pass. They include:
  - exam-style invariants and typography for 8 beam designs;
  - clause summaries for every beam reference;
  - a sweep of 384 beams with no throw, no NaN, and enough steel wherever the tool chose the bars.
- `tsc --noEmit` is clean. `npm run build` succeeds and is injected into `ec2-rc-design-guide.html`.
- Browser (Playwright):
  - 1440 px: beam workspace, 3D, section and diagrams. No console errors.
  - 390 px: single, continuous and cantilever, plus the slab. No sideways scroll.
  - The calculation sheet renders with no MathJax errors.
- PDF:
  - Sample beam reports (single, T continuous, doubly reinforced) rendered and read page by page.
  - The browser download produced `EC2-Beam-design-2026-10-20.pdf`, 53 pages, with the 3D view on page 8.
