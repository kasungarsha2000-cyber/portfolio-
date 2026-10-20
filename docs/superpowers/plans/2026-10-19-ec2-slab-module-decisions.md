# EC2 RC Design Studio — slab module: decisions and deferred items

Built from the execution ledger of `2026-10-19-ec2-slab-module.md` (Tasks 1–23 and the final whole-branch review).
Each ruling is a decision taken on the owner's behalf: what was decided, why, and what it costs if wrong.

## Rulings, in the order they were made

1. Setup: Ruling: work on a branch in the existing checkout instead of a separate worktree — the owner's preview server and .claude/launch.json serve this folder — cost if wrong: none (single developer, feature branch)
2. Setup: Ruling: add `.superpowers/` to .deployignore (done in Task 1) — the SDD workspace lives inside the deployed folder and rsync would otherwise upload it — cost if wrong: none
3. Task 1: Ruling: vitest runs engine tests in the node environment and only *.test.tsx in jsdom (brief said jsdom for all) — jsdom startup costs ~11 s per run; engine code has no DOM — cost if wrong: none (a DOM-needing .ts test would fail loudly)
4. Task 6: Ruling: SLS test uses toBeCloseTo(…, 12) instead of exact toEqual — floating-point sums (5.875 + 0.3·2) are not exactly representable — cost if wrong: none
5. Task 6: Ruling: the "no wind" assertion checks the cases list (value) and the per-case steps, not the intro note — the note "No wind load entered, so only the imposed-load combinations apply." explains the choice to students; the spec anti-goal is an irrelevant combination, not the word — cost if wrong: a reviewer may want the note reworded
6. Task 8: Ruling: arrangements() takes an extra optional `spans` and enforces the 5.5(4)b adjacent-span ratio 0.5–2 for any redistribution (δ < 1 throws; SL option (c) is refused with a listed reason) — 5.5(4) only permits redistribution within that ratio — cost if wrong: option (c) unavailable for very unequal spans
7. Task 8: Ruling: envelope caseIds are composite `<loadCase>/<arrangement>` (e.g. `Q-lead/alt-odd`); spanSagging is found analytically per span (parabola vertex), not from stations — the plan's x = 1675 / 1680 fall between stations — cost if wrong: none
8. Task 8: Ruling: supportHogging.M is floored at 0 (no hogging → 0) and unpatterned (wind/uplift) cases take no redistribution — keeps "hogging" meaning literal; redistribution is defined for the gravity arrangements — cost if wrong: uplift support moments are conservative
9. Task 15: Ruling: the recommended-profile l/d test expects "= 62.30" (the plan wrote 62.295 → "62.29"); 62.295 rounds to 62.30 — cost if wrong: none
10. Task 15: Ruling: designFlexure treats |M| ≤ 1e-6 Nmm as zero and guards the ε_s note — round-off at a cantilever tip produced "Infinity ‰" text (found by the cantilever clean-report test) — cost if wrong: none
11. Task 15: Ruling: Sri Lanka option (c) "Q_k ≤ 5 kN/m² excluding partitions" is checked with Q_k including partitions — arrangements() takes one Q_k — cost if wrong: option (c) refused slightly early when heavy partitions push Q_k past 5
12. Task 15: Ruling: one uniform bottom layer for all spans, designed for the largest span moment; top bars designed per support; cantilevers with no sagging get A_s,min bottom bars; cantilever deflection uses the top steel at the root (Table 7.4N note: ρ at the support for cantilevers) — cost if wrong: slightly heavy bottom steel in shorter spans
13. Task 15: Ruling: shear is taken at the support face located a_i = min(h/2, t/2) from the analytical support line (consistent with l_eff of 5.3.2.2); A_sl = bottom steel at simple supports, top steel where top bars exist — cost if wrong: none for the regression (matches 20.769 kN/m)
14. Task 16: Ruling: PlateResult gains `summary.edgeShear` (largest line reaction per edge, corners excluded) and `reactions.total`, tested against equilibrium and Timoshenko's 0.420qa mid-edge reaction — Task 9 had no shear output and two-way shear needs one — cost if wrong: none (additive)
15. Task 16: Ruling: SlabResult.layout gains optional `twoWay` (both bottom layers, top bars per continuous edge) and ChooseArgs gains `dFor` (inner-layer depth) — the one-way layout cannot describe a panel — cost if wrong: none (optional fields)
16. Task 16: Ruling: two-way shear uses the plate line reaction at the support line (not reduced to the face) and corner reinforcement is sized for |m_xy| over 0.2·l_x — EC2 gives no corner quantity — cost if wrong: conservative
17. Task 17: Ruling: calc-sheet groups are collapsed by default and only an opened group typesets its equations (`openAll` renders everything; the content test uses it) — typesetting ~200 equations on every recalculation would make the inputs sluggish — cost if wrong: students click to open groups
18. Task 17: Ruling: A_s,req is shown to 2 decimals (plan test expects "340.96") — cost if wrong: none
19. Task 17: Ruling: equations are injected with dangerouslySetInnerHTML from MathJax output of engine-built TeX only (numbers, never student text; MathJax renders text as glyph paths) — cost if wrong: none identified
20. Task 18: Ruling: added ui/slab/form.ts (SlabForm with one input object per slab type; switchKind carries the shared inputs and keeps each type's own h and geometry; normaliseForm merges partial saves with the examples; runDesign refuses empty number fields with "<label>: enter a number.") with form.test.ts — the brief names no state model, and an empty field would send NaN into the two-way engine, which does not validate loads — cost if wrong: none
21. Task 18: Ruling: the results summary (with the pdf slot) and warnings sit in the right column under the visuals slot (App passes them to SlabWorkspace as children; sticky on desktop ≥ 820 px tall) — spec §9 puts results "under" the visual tabs and students should see results while editing — cost if wrong: a layout move
22. Task 18: Ruling: an input error (status fail with no checks) replaces the summary with a role="alert" banner; a design that fails its checks keeps the summary with the "Design does not pass" verdict — cost if wrong: none
23. Task 18: Ruling: build output (ec2-design/ and the injected host page) is committed with each UI task so the host page never references deleted assets — cost if wrong: larger diffs
24. Task 19: Ruling: the diagram test uses the continuous example with slOption 'b' — the plan's −17.27 kNm/m is the option (b) support moment (oneWay.test pins it); the default Sri Lanka option (c) gives −13.82 from a single case, which would not exercise "polylines = cases + 2" — cost if wrong: none
25. Task 19: Ruling: added plateStripSvg (m_x and m_y along the panel centre lines) for the two-way Diagrams tab — two-way results have no beam envelope, and the spec asks for moment graphs — cost if wrong: none (additive)
26. Task 19: Ruling: the utilisation chart sits in the Diagrams tab under the BMD/SFD (and goes into the PDF in Task 21), not directly under ResultsSummary — the summary table already draws a utilisation bar per check, so a second chart there would repeat it — cost if wrong: one JSX move
27. Task 19: Ruling: sections label layers B1/B2/T1 from the geometry (main bars are the inner layer when h − d > c_nom + φ/2), and the visuals open on the Section tab (3D loads on demand in Task 20) — cost if wrong: none
28. Task 20: Ruling: the model is built from the physical geometry, so its length is Σ l_n + Σ t (4200 mm for the single span), not "l_eff + support widths" as the plan wrote — l_eff already includes part of each support width, so the plan's figure double-counts — cost if wrong: none
29. Task 20: Ruling: once the 3D tab is opened, Viewer3D stays mounted (hidden on other tabs) so it keeps its camera and the PDF can take a snapshot; three.js, OrbitControls and slabScene load as separate chunks (≈ 180 kB gzip), and the legend colours live in three/colours.ts so the main bundle never imports three — cost if wrong: none
30. Task 20: Ruling: supports are drawn below the slab (fixed ends and continuous edges in a darker grey); a panel's long-span bottom layer is its own mesh 'bars-bottom-y' (#374151) because both panel directions are main steel — cost if wrong: none
31. Task 21: Ruling: pageMargins are [40, 64, 40, 56] — 40 pt at the sides as the brief says, with extra room top and bottom for the logo header and the page/disclaimer footer — cost if wrong: none
32. Task 21: Ruling: the Roboto font table is imported as raw text (vfs_fonts.js?raw) and its object literal parsed (vfsFromSource) — the file assigns to `this.pdfMake`, and `this` is undefined once Vite bundles it as a module (the first browser run failed with exactly that) — cost if wrong: none
33. Task 21: Ruling: savePdf listens for 'unhandledrejection' while pdfmake runs — pdfmake 0.2 reports layout errors only that way and never calls the download callback, so the button would otherwise wait forever (seen in the browser) — cost if wrong: an unrelated rejection during the ~2 s of PDF generation would be reported as a PDF failure
34. Task 21: Ruling: inline symbols go in their own auto-width stack column — pdfmake reads `width` as both column width and SVG width, and 'auto' produced NaN paths (77 of 170 SVGs); a test now requires every SVG node to have a numeric width — cost if wrong: none
35. Task 21: Ruling: each group title is a header row of its table (keepWithHeaderRows: 1, repeats on continued pages) and each drawing is an unbreakable heading + figure — headings were left alone at page feet — cost if wrong: none
36. Task 21: Ruling: step status is printed as PASS / FAIL / CHECK text (Roboto lacks reliable ✓/✗ glyphs); project and student names are remembered in this browser only (localStorage, per viewer) — cost if wrong: none
37. Task 21: Ruling: on two-way panels the section drawings call the cross bars "Bars in the other direction", not "Distribution bars" — both panel directions are main steel — cost if wrong: none
38. Task 22: Ruling: the hero, breadcrumb and badge styles live in an inline <style> block in the page, as tools.html does, so style.css is unchanged and no ?v= bump is needed; the hero shares the app's 1248 px content column so both left edges line up — cost if wrong: none
39. Task 22: Ruling: the tools.html card no longer claims EN 1992-1-1 +A1:2014 or slab punching shear; slabs are listed as available and the other members as "Coming soon" — the spec defers punching shear and the tool cites EN 1992-1-1:2004 with corrigenda only — cost if wrong: none
40. Task 22: Ruling: the page was missing from sitemap.xml, so it was added (lastmod 2026-10-19) and tools.html's lastmod bumped — cost if wrong: none
41. Task 23: Ruling: the two-way cross-check always uses Table 3.14 (cornersRestrained: true) — the plate model's simple supports hold the corners down and the tool designs corner torsion steel; Table 3.13 (corners free to lift) is implemented but not shown — cost if wrong: none
42. Task 23: Ruling: the BS 8110 coefficients are applied to the EC2 design load w_d (not BS n = 1.4G_k + 1.6Q_k) so the comparison is like for like; l_y/l_x > 2 uses the 2.0 column with a note; a panel with a free edge gets a single info step and BS 8110 is left out of its references — cost if wrong: none
43. Task 23: Ruling: the "Reading the comparison" note describes the direction of the differences instead of a % band — on the examples span moments differ by 10–29 % but continuous-edge moments by 32–76 % (plate edges fully fixed, elastic peaks; Table 3.14 redistributes to 4/3 of span) — cost if wrong: none
44. Final: Ruling: the free-edge warning text in twoWay.test (pinned by the plan) is updated to the new behaviour — the old text told students to calculate deflection in every free-edge case, which is no longer what the tool does — cost if wrong: none

## Final review

A fresh reviewer (Opus) reviewed 413d72a..8348c5e and answered "not ready to merge" with 3 Critical and 6 Important findings. All of them, plus duplicate calc-sheet step ids (raised from Minor), were fixed test-first in one pass:

- I3 round-off hogging at pinned ends (relative tolerance 1e-6·max|M| in supportHogging) — review.test "6.10a/b with a downward wind: support D has no round-off hogging" RED→GREEN, suite 212/212
- C3 cantilever deflection skipped at the end of a continuous strip (root = support i + 1 when the left end is free, else i) — review.test "right-hand / left-hand cantilever … is checked and fails" RED→GREEN, suite 212/212
- I1 verdict ignored failing steps (shared verdict(): any failing step fails the design and the message names it) — review.test "continuous slab, manual top bars H16 @ 400" and two-way twin RED→GREEN, suite 212/212
- duplicate 'partial-fixity' step ids (suffixed and titled per support) — review.test "step ids are unique…" and "partial fixity at both ends names each support" RED→GREEN, suite 212/212
- I5 out-of-range inputs used silently (validateCommon in both orchestrators: concrete class, exposure, working life, d_g 5–40, fire cover ≥ 0, RH 20–100, t₀ ≥ 1, use category, partitions, loads ≥ 0, wind, expression, manual bar sizes; steel() refuses f_yk < 400 per 3.2.2(3)P) — review.test "I5 …" (8 cases) RED→GREEN, suite 226/226
- I6 corrupt saves could crash the page / silent fallback (readSaved distinguishes none/ok/corrupt/blocked; normaliseForm keeps the example for any wrongly-shaped field and resets mismatched spans/widths; runDesign never throws; the workspace status line says when saved inputs were unreadable or storage is blocked) — persist.test "readSaved…", form.test (3), workspace.test (2) RED→GREEN, suite 226/226
- I2 automatic bars ignored crack control and the crack row showed an invented demand (crack control is part of every bar choice when h > 200; the crack row shows A_s,min vs A_s,prov when 7.1 is not met, otherwise φ vs φ_s,max or s vs s_max, whichever route is better — all values from the calc sheet) — review.test "h = 300, three 7 m spans: the automatic bars pass crack control" and "a failing crack check shows the quantities from the calculation" RED→GREEN, suite 230/230
- I4 two-way top bars along continuous edges were never crack-checked (every section is checked, the worst governs) — review.test "two-way: top bars along continuous edges are crack-checked" RED→GREEN, suite 230/230
- C2 free-edge panels got a deflection PASS on the wrong span and steel (deflection follows how the panel spans: both x edges supported → one-way l_x with x bars; both y edges → one-way l_y with y bars; one continuous edge → cantilever with its top bars; otherwise a failing "must be calculated (7.4.3)" step; the same rule drives the automatic bar choice) — review.test "C2 …" (3) RED→GREEN, suite 234/234
- C1 wind uplift did not design the top face while saying it did (one-way: a full-length top layer designed for the largest span hogging from the net-upward cases, uplift sagging over supports already in the bottom layer; two-way: every plate moment reversed by f = |w_d,min|/w_d,max — a top mesh in both directions for the span hogging, and the edge sagging included in the bottom bars; reversal steel shown in sections, 3D, PDF and checks, excluded from crack control as wind has ψ₂ = 0; the old "check top reinforcement" warning removed) — review.test "C1 …" (3) and slabScene.test "wind uplift adds the full-length top layer" RED→GREEN, suite 239/239

## Deferred minors — done at the owner's request (2026-10-20)

All nine were carried out on the branch, each test-first:

- **Sri Lanka Table NA.3 note 5:** the 1.5 limit now applies to A_s,prov/A_s,req, as the NA states, before the 500/f_yk factor (it was applied to 310/σ_s). Cost if wrong: none.
- **Large l/d limits:** when the basic l/d from Expression 7.16a is more than twice the "lightly stressed" Table 7.4N value, the calc sheet explains that the expression rises steeply at very low ρ and suggests a calculated check (7.4.3); the CEN profile notes that EN 1992-1-1 sets no upper limit on 310/σ_s. Cost if wrong: none (notes only).
- **Wind-leading cases:** wind now acts on every span at once and only the imposed part of each combination is pattern-loaded (wind-leading cases were not patterned at all). Ruling: wind is uniform rather than patterned — a gust loads the whole roof; cost if wrong: span moments in wind-leading cases slightly lower than with patterned wind.
- **Roofs (category H):** EN 1991-1-1 3.3.2(1) says imposed loads *need not* be combined with wind on roofs (an allowance, not a prohibition, as the review had it). Ruling: the tool takes the allowance, so imposed load and wind are applied separately (6.10a/b adds a wind-only 6.10a case) — the usual practice; cost if wrong: roof designs are less conservative than before by the ψ₀ terms.
- **Plate stiffness unit:** shown in MNm²/m.
- **Corner bars:** recorded in the layout and drawn in the 3D view (top and bottom, both directions, over 0.2·l_x at each held corner); if no arrangement fits, a failing step says so instead of omitting them.
- **Twisting moments (Wood–Armer):** bottom bars are designed for m ± |m_xy| (Wood–Armer) everywhere outside the held-corner zones, top bars at continuous edges for the Wood–Armer top moments, and free edges get U-bar top steel for the twisting along them (9.3.1.4). Ruling: corner zones (0.2·l_x squares at held corners) are left to the corner bars, consistent with the corner ruling of Task 16; deflection uses the same design moments as the bars, crack control and the BS 8110 cross-check use the elastic moments. Cost if wrong: two-way bars slightly heavier than before.
- **Two-way shear:** the edge reaction is averaged over a 1 m width along the edge (the same 1 m design strip as everywhere else) instead of taking the peak nodal value, which spiked near free corners. Cost if wrong: shear near free corners is less conservative than the peak.
- **No bars found:** the message now names the closest arrangement tried and the check it failed, with numbers.
- **NDP `verified` flag (spec §6):** every NDP source carries `verified: true` (all were checked against the page images, VERIFIED-EQUATIONS.md NDP-* entries) and the calc-sheet badge shows it as a tooltip.

## Calc sheet presentation — done at the owner's request (2026-10-20)

- **Subscripts:** descriptive subscripts in equations are set upright (f_ck, A_s,req, γ_C), as the Eurocodes print them; coordinate subscripts x and y stay italic. Plain-text notes, titles, checks, warnings and diagram labels show engineering shorthand ("A_s,req", "σ_s") with real subscripts on screen, in the PDF and in the drawings. Ruling: the upright rule is applied automatically to every equation (any subscript containing a letter other than x or y) — cost if wrong: a variable subscript shown upright.
- **Solved equations:** every calculation with a result now ends "= value unit" on its substituted line (added when the line stops at the working), and display equations are centred on screen and in the PDF. The output column keeps the value.
- **Clause pop-ups:** every clause, table, figure and expression reference (and every National Annex badge) is a link that opens a pop-up with the edition and clause, a short summary written for the tool, the equation or values the tool uses, and the PDF and printed page numbers. Ruling: the standards' own wording is BSI/CEN copyright and cannot be published on a public site, so the pop-ups paraphrase and point to the page instead of quoting — cost if wrong: none (quoting would be the risk). A test checks that every reference the engine can cite has a summary and a page.
- **Diagrams in the calc sheet:** the Analysis group opens with the bending moment and shear force diagrams; each bending group opens with the moment diagram marking its design value and position, plus its cross-section; the Shear group opens with the shear force diagram marking the design shear at the support face; two-way panels show the plate moment strips and the reaction along the governing edge with its 1 m average. Diagrams carry support letters, span dimensions, axis units and governing values. The same figures appear in the PDF.

## Browser checks recorded

- Browser check (Task 20): single span, continuous, cantilever and two-way all render in the 3D tab; orbit works; no console errors.
- Browser check (Task 21): single-span PDF generated in the browser (11 pages, 698 kB, 3D snapshot embedded, file EC2-Slab-library-annex-2026-10-19.pdf); rendered with PyMuPDF: equations vector-sharp at 400 %, values match the screen (A_s,req 341.0, H10 @ 225), logo 1.47:1 not stretched; two-way PDF (15 pages) also checked.
- Browser check (Task 22): 1280 px and 375 px — all four slab types compute, NA switch changes results (97.7 % → 97.2 %), UK option disabled, calc groups expand (63 steps with all open), PDF generated at both widths (single span 11 pages, continuous 18 pages), navbar logo swaps on scroll (logo-on-dark → logo-on-light), no horizontal scroll at 375 px on any tab, 3D gate shown on phones; the one console error is a stale entry from the pre-fix PDF run in Task 21 (count unchanged after fresh PDFs); grep katex → nothing.
- Browser check (final): uplift strip shows "Top, full length (uplift)" section and the load-reversal check; unreadable saves show the notice and load the example; a panel on two adjacent edges no longer passes; build committed.

## Exam-style calc sheet, custom National Annex and UI overhaul (owner's request, 2026-10-20)

Owner's brief: the calc sheet should read like a student's exam answer, step by step. The owner said to go ahead without more questions, so the calls below are mine.

- **One relation per line.** Each step is written as an aligned chain (`\begin{aligned}`), one relation per row, with the `=` signs lined up: the formula, then the numbers put in, then any intermediate working, then the value with its unit. Example: f_ctm = 0.30 f_ck^(2/3), then = 0.30 × 30^(2/3), then = 2.896 MPa. When a value is capped or selected, the inequality gets its own row and a "∴ symbol = value" row ends the chain (k = 2.155 > 2.0 ∴ k = 2.000). A relation inside brackets, such as "(≤ 2.0)", is a condition and does not start a row.
- **Combined expressions are solved separately.** A max/min of formulas is worked out term by term first (A_s,min,1 = 0.26 f_ctm/f_yk b_t d, then A_s,min,2 = 0.0013 b_t d), then the selection is taken on the numbers (A_s,min = max(188.3; 162.5) = 188.3). This applies to A_s,min, V_Rd,c (v_Rd,c, then max with v_min), c_min, l_bd/l_b,min, l_0/l_0,min, s_max, the minimum clear spacing and c_nom with fire. Steps that held two equations on one line (",\quad") are split into sub-calculations. Checks are shown as their own rows, for example "V_Ed ≤ V_Rd,c" then "20.77 ≤ 81.33 kN/m". The bending groups also show the effective depth (d = h − c_nom − φ/2) and the steel strain check (ε_s ≥ ε_yd), as an exam answer would.
  - **Model change:** Step gains `parts` (sub-calculations worked first) and `compare` (a check shown after). Ruling: tests enforce the rule on every engine string (no ",\quad", and no max/min of unsolved formulas in a substituted line). Cost if wrong: none.
- **Clause pop-ups:** page numbers are removed, since they depend on the edition and printing the reader has. The dialog scrolls vertically within the viewport. Equations are shown one per line and scroll sideways only inside their own box. The pop-up has a header (document chip, clause, title), the summary, "What the tool uses" with the equations, and a footer with the copyright note and Close.
- **Custom National Annex:** a new "Other National Annex (enter values)" option. The student can start from the recommended values or the Sri Lanka NA, name the annex, and edit every NDP the tool uses:
  - γ_G,sup, γ_G,inf, γ_Q, ξ, and ψ₀/ψ₁/ψ₂ for each category and wind;
  - γ_C, γ_S, α_cc, α_ct and f_yk,max;
  - Δc_dev and the three Δc_dur;
  - k₁, k₂ and k₅ (redistribution, f_ck ≤ 50);
  - the load arrangement rule;
  - the C_Rd,c and v_min coefficients;
  - w_max (X0/XC1 and other exposures);
  - K for the five systems and the A_s,prov/A_s,req cap;
  - the s_max rules;
  - k₁ and k₂ for the clear spacing.

  Values are range-checked, saved with the inputs, and listed in their own calc-sheet group and in the PDF. NDP badges read "entered by you" and are marked unverified. Ruling: UK stays disabled as a preset; a UK student can enter the UK values as a custom annex. Cost if wrong: none.
- **Exam figures in the calc sheet and PDF:**
  - loading diagram (actions);
  - effective span sketch (analysis);
  - cover and effective depth sketch;
  - rectangular stress block with strain, stress, forces and lever arm (bending, with this design's numbers);
  - cracked elastic section (cracking, when it is calculated);
  - a reinforcement elevation for one-way slabs (detailing).
- **UI overhaul:**
  - a compact member strip;
  - a sticky input panel with units shown as suffixes;
  - a results header with the verdict and key outputs;
  - the calc sheet styled as a calculation pad: a header block, ruled Ref | Calculation | Output columns, a contents list with pass/fail marks, and open-all/close-all controls.
- **Drawings:**
  - concrete stipple hatching drawn as explicit marks (no SVG patterns, so the PDF renders them);
  - dimension lines with ticks;
  - filled moment and shear envelopes;
  - proper pin, fixed and free support symbols;
  - bar labels with leaders.
- **3D view:**
  - soft shadows and a ground grid;
  - concrete with edges and an X-ray/solid toggle;
  - a section cut that shows the bars;
  - smoother steel bars;
  - view presets (3D, plan, elevation);
  - dimension labels drawn into the canvas, so the PDF snapshot keeps them.

### Carried out (2026-10-20)

- **Working:** `render/working.ts` lays every step out as an aligned chain. The `parts`/`compare` fields are on `Step`. `engine/slab/exam.test.ts` checks the rules on eleven slab variants: no two equations on one line, the final max/min taken of numbers, and every chain ending in its value.
- **New steps:**
  - effective depth (d = h − c_nom − φ/2, and the inner-layer form);
  - steel strain (ε_s ≥ ε_yd), which now also fails the design if the steel would not yield. Ruling: an unyielded design fails rather than passing with f_yd. Cost if wrong: none for the presets (x/d limits keep ε_s above ε_yd); it only bites with unusual custom k₁/k₂.
- **Custom National Annex:** `engine/ndp/custom.ts` holds `customFrom`, `customProfile`, `validateCustom` and `customValuesGroup`. Ruling: k₂ is entered as a number for ε_cu2 = 3.5 ‰, since the tool stops at C50/60. Cost if wrong: none within the tool's range.
- **Drawings in the PDF:** pdfmake's SVG renderer treats every `<tspan>` boundary as a space. The PDF copy of each drawing (`pdfSvg`) sets text in Roboto and takes that space back with a negative dx, unless the run starts with a space. Drawing symbols are upright.
- **Bug found in self-review and fixed:** cover steps were added through `groups[1]`, which a custom-annex values group would displace. They now go to the cover group by name, with a test.
- **Browser check (Playwright, 1440 px and 390 px):**
  - all four slab types and a custom annex design pass;
  - figures appear in their groups;
  - Open all / Close all and the contents rail work;
  - the 3D view loads with labels, see-through and section cut;
  - no console errors or warnings;
  - no sideways scrolling inside the app at 390 px.
- **PDF check:** sample PDFs built in Node (`scripts/pdf-sample.ts`) and rendered with PyMuPDF:
  - single span: 19 pages;
  - custom annex: 20 pages;
  - two-way: 33 pages;
  - aligned working, the sketches, subscripts and the National Annex values group all print correctly.
- **Final review:** a self-review of the diff only (no separate reviewer was run for this round).

## Report and subscript fixes (owner's request, 2026-10-20)

- **Subscripts:** starred symbols (m*_x, φ*_s) and subscripts holding Greek letters or decimals (Δc_dur,γ, f_ctk,0.05) are now set properly. `render/typography.test.ts` checks that no note, title, warning or caption of nine designs keeps a raw underscore.
- **PDF report order:**
  1. cover page (title, member, verdict band, project details, reinforcement);
  2. disclaimer (scope limits, standards' copyright, no AI in the numbers, no warranty);
  3. about the tool (how to read the Ref. | Calculation | Output layout, units and conventions, method, editions);
  4. contents and a list of figures, each with page numbers;
  5. 1 Input data in grouped tables, ending with the 3D view (Figure 1);
  6. 2 Results summary (reinforcement schedule, checks, utilisation chart);
  7. 3 Calculation, with numbered sections 3.1 … and numbered figures;
  8. 4 References.
- **Formatting:**
  - body text at 1.5 line spacing (tables and notes slightly tighter so the equations stay with their text);
  - 15 mm side margins;
  - a header (logo, report and member) and a footer (page x of y) from page 2;
  - the cover carries its own foot line.
  - Ruling: each calc section heading is a separate heading above its table rather than a repeated table header row, because pdfmake records a repeated header row's contents entry on the table's last page. A page-break rule keeps a heading off the foot of a page. Cost if wrong: none.
- **3D image in every report:** the student's own 3D view is used when the 3D tab is open; otherwise the PDF button draws one off screen (`three/stage.ts`, shared with the viewer). If WebGL is off, the report says the image is not available.
- **Checks:**
  - sample PDFs built in Node and in the browser;
  - single span: 24 pages, without the 3D image (Node);
  - two-way custom annex: 31 pages, from the browser, with the 3D image after the inputs;
  - pages rendered with PyMuPDF and read.
