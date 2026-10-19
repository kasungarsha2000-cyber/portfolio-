# EC2 RC Design Studio — Design

Date: 2026-10-19 · Owner: Kasun Samarasinghe · Status: owner decisions recorded; awaiting approval

## 1. Intent

A free web tool on kasunsamarasinghe.com that teaches **reinforced concrete design to Eurocode 2** to students. The student designs one member at a time: they enter geometry, materials and characteristic loads, and the tool shows the complete design the way a good hand calculation would. It covers the load combinations, the analysis, every check, and every equation written out symbolically, then with numbers, with its clause, expression number and edition. It ends with a downloadable PDF calc sheet.

The point is **trust and learning**. Every number on screen must be traceable to a clause the student can look up. The calculations are deterministic code written by hand from the standard. No AI is involved in any calculation.

## 2. Goals

1. **Replace `ec2-rc-design-guide.html` entirely**, keeping the same URL so existing links, the sitemap and search ranking still work. Nothing of the old page content is kept.
2. Cover **RC members designed to EN 1992-1-1**, one member at a time, built and released in this order:
   1. **Slabs** (first release; detailed in §8)
   2. Beams (rectangular and flanged, continuous)
   3. Columns (braced/unbraced, slenderness, second order, biaxial)
   4. Pad and strip footings
   5. Walls
   6. Pile caps (strut-and-tie)
   7. Deep beams, corbels (Annex J), staircases (as one-way slabs), tie beams and ties (9.10)
3. **The tool works out the forces itself.** The student enters only characteristic actions:
   - **G_k**: self-weight is added automatically from geometry, plus any superimposed dead load;
   - **Q_k**: imposed load, with the category picked from EN 1991-1-1 and the value suggested but editable;
   - **W_k**: wind, **optional**. Every part of the tool must work, and read correctly, when wind is absent.
4. **National Annex selector:** Sri Lanka, United Kingdom, India. India has no Eurocode NA, so it uses the CEN recommended values, labelled "Recommended values (no National Annex)".
5. **Step-by-step calc sheet.** Each step shows the symbolic equation, the substituted equation, the result with units, pass/fail where relevant, and the reference: document, edition, clause, expression number. Where a value is a Nationally Determined Parameter, the step names the NA and its value.
6. **Visuals:** a 3D view of the member with its reinforcement, 2D cross-sections, and graphs: bending moment and shear force envelopes for each load arrangement, utilisation chart, and later the column N–M interaction diagram and footing pressure diagram.
7. **PDF download:** a direct file download (not the browser print dialog) of an A4 calc sheet in the site's branding. Equations and diagrams must be vector.
8. **References panel:** every document used, with full edition (e.g. "EN 1992-1-1:2004 incorporating corrigenda January 2008 and November 2010"; "NA to SLS EN 1992-1-1:2013 + AMD 522:2019").

## 3. Non-goals (for now)

- Structural steel (EC3) — explicitly deferred by the owner.
- Whole-structure or frame analysis. Each member is analysed on its own (owner's decision).
- Prestressed concrete, lightweight aggregate concrete (Section 11), plain concrete (Section 12), fire design (EN 1992-1-2), seismic design (EN 1998), geotechnical design (EN 1997). For footings, the student enters the design bearing resistance; the tool does not derive it.
- Calculating wind loads from wind speed (EN 1991-1-4). Wind is entered as a load.
- User accounts or server-side storage.

## 4. Anti-goals (would be a failure even if it "works")

- A number on screen or in the PDF that cannot be traced to a shown equation and clause.
- Silent extrapolation. If an input is outside a method's validity (e.g. f_ck > 50 MPa in a simplified expression, a slab outside the conditions of a simplification), the tool says so and stops or switches method visibly.
- The PDF and the screen disagreeing in any value.
- An equation coded from the OCR text without checking it against the PDF page image (see §7).
- Publishing copyrighted standard text on the website. The site shows clause numbers, equations and short paraphrases only.
- A wind-dependent step that crashes, shows `NaN`, or shows an irrelevant combination when W_k is not given.

## 5. Constraints

- **Hosting:** the site is static HTML/CSS/JS in `Website V2.2/`, deployed by `rsync` to the owner's Ubuntu/nginx server (`DEPLOY.md`). The tool must also be static: no server process, and the PDF is generated in the browser.
- **Standards available** (Markdown copies in `../standards/`, outside the website folder; see its `README.md`):
  - EN 1990:2002+A1:2005; EN 1991-1-1:2002; EN 1992-1-1:2004 (corrigenda 2008, 2010; **not** A1:2014);
  - NA to SLS EN 1992-1-1:2013 + AMD 522:2019 (Sri Lanka).
  - **Missing:** UK NA to BS EN 1992-1-1, UK NA to BS EN 1990, and any Sri Lanka NA to EN 1990.
- **Branding:** match the existing site (`style.css`): green `#22c55e` / hover `#16a34a`, text `#111111`, grey `#6b7280`, border `#e5e7eb`, fonts Plus Jakarta Sans and Fira Code, site navbar, footer and mobile dock as on the other subpages. Logo files and usage rules are in `docs/brand/README.md`.
- **Audience:** students, so desktop and phone. On phones the layout stacks, and the 3D view loads only on demand.

## 6. Architecture (decided)

- **App source:** `Website V2.2/ec2-app/`, using Vite + TypeScript. React is the default UI framework, as in the owner's earlier steel app; the builder may choose otherwise. The build output goes to `Website V2.2/ec2-design/` (hashed assets), which is deployed.
  - `ec2-app/` (source and `node_modules`) and `docs/` are added to `.deployignore` so they are never uploaded.
- **Host page:** `ec2-rc-design-guide.html` is rewritten as a normal site page (same `<head>` SEO pattern, navbar, breadcrumb, footer, mobile dock) with a mount element and the built CSS/JS. `tools.html` and `sitemap.xml` are updated to describe the new tool.
- **Calculation engine:** a pure TypeScript library inside `ec2-app/src/engine/`, with no DOM. Layers:
  - `ndp/`: one **profile** per National Annex. Each NDP has its value, source document, clause and a `verified` flag. Profiles: `recommended`, `sri-lanka`, `uk`, and `india` (an alias of `recommended`).
  - `actions/`: EN 1990 combinations and EN 1991-1-1 imposed-load categories.
  - `analysis/`: continuous-beam stiffness solver; plate solver for two-way slabs (§10.1).
  - `design/<member>/`: the checks.
  - `report/`: the step model.
- **One report model drives everything.** Every engine function returns its result plus an ordered list of `Step`s: `{ id, title, ref: { doc, edition, clause, expression }, latexSymbolic, latexSubstituted, result: { value, unit }, status?, ndp?, note? }`. The on-screen calc sheet, the summary table and the PDF all render this same list.
- **Units:** the engine works in N and mm (MPa) internally. Inputs and outputs are shown in kN, m, mm, kNm, kN/m², MPa, and each step states its units.
- **Rendering:**
  - Equations: MathJax 3 with SVG output (vector, the same on screen and in the PDF).
  - 2D sections and graphs: SVG drawn by the app's own code, with no chart library. The same SVG goes into the PDF.
  - 3D: three.js, lazy-loaded. A PNG snapshot of the 3D view goes into the PDF.
- **PDF:** generated client-side. The default is pdfmake with embedded SVG; the builder may choose another library if it keeps equations and diagrams vector and gives a direct download.
  - Contents: header with logo, title, NA and edition; project fields (student name, project, date — optional inputs); inputs table; the full calc sheet; diagrams; references; disclaimer; page numbers.
- **State:** inputs autosave to `localStorage` per member, wrapped in try/catch. There is "Export inputs" / "Import inputs" as JSON, and a "Reset to example" that loads a worked example.
- **Disclaimer** on the page and in the PDF: an educational tool; results must be checked by a qualified engineer.

## 7. Standards verification workflow (decided)

The OCR text in `standards/EN*.md` garbles equations. The rule:

1. Find the clause in the `.md` file, using the clause-numbered headings.
2. Open that PDF page as an image and read the equation and its conditions from the image.
3. Record the clean LaTeX, symbols, units, conditions and NDPs in `standards/VERIFIED-EQUATIONS.md`, with the PDF page number.
4. Only then implement it. The engine function and its unit test both cite the `VERIFIED-EQUATIONS.md` entry.
5. Every NDP value in the `sri-lanka` profile cites its row in `NA-SLS-EN1992-1-1-2013.md`. The **UK profile stays disabled** (shown as "awaiting National Annex") until the UK NA documents are supplied and verified.

**Tests:** Vitest unit tests per equation. Regression tests per member use full worked examples. The analysis solvers are checked against closed-form results: for example, a two-span continuous beam under UDL has a support moment of wL²/8, and the plate solver is checked against Timoshenko plate tables.

## 8. First release: Slab module

### 8.1 Slab types

| Type | Supports | Analysis |
|---|---|---|
| One-way, single span | simply supported, or one/both ends fixed | statics |
| One-way, continuous | 2–6 spans, user span lengths, end conditions per end | stiffness method, per 1 m strip |
| Cantilever slab | fixed at one end, optional back-span | statics / stiffness |
| Two-way panel | each edge: simply supported, continuous or free (rectangular panel) | linear elastic plate analysis (design), with the BS 8110 coefficient method shown as a cross-check (§10.1) |
| Flat slab with punching shear | — | **deferred**: a later slab sub-module (EC2 Annex I equivalent frame, plus 6.4 punching) |

The tool suggests one-way vs two-way from l_y/l_x (> 2 → one-way) and explains why; the student can override.

### 8.2 Inputs

- **National Annex.**
- **Geometry:** spans, thickness h, support widths.
- **Concrete class:** C20/25 to C50/60 at first, so the simplified expressions stay valid.
- **Steel grade:** f_yk, capped at 500 MPa when Sri Lanka is selected (3.2.2(3)P).
- **Exposure class and design working life:** these give the structural class (Table 4.3N) and c_min,dur (Table 4.4N).
- **Fire cover:** an optional extra cover, entered by the student; fire design itself is out of scope.
- **Bar diameter(s).**
- **Loads:** superimposed G_k (kN/m²); Q_k category (EN 1991-1-1 Table 6.1/6.2) with an editable value; partitions allowance (6.3.1.2(8)); optional W_k (kN/m², + downward / − uplift).

### 8.3 Actions and combinations (EN 1990)

- **ULS STR:** Expression 6.10, or the less favourable of 6.10a/6.10b, as the NA allows. γ_G,sup / γ_G,inf, γ_Q, ξ and ψ come from Table A1.1 / A1.2(B) through the NA profile.
- **Two variable actions** (imposed + wind) give one combination with imposed leading and one with wind leading. Uplift cases use γ_G,inf = 1.0, which matters for cantilevers and roof slabs.
- **With no wind,** only the imposed-leading combinations appear.
- **SLS:** characteristic, frequent and quasi-permanent combinations (6.5.3), used for deflection and cracking.
- **Load arrangements for continuous slabs:** EC2 5.1.3, as the NA decides. Sri Lanka allows option (a), (b), or (c) "all spans loaded with 20 % support-moment reduction" when its three conditions are met. The tool checks those conditions, says which arrangements it used and why, and plots each arrangement plus the envelope.

### 8.4 Checks (EN 1992-1-1)

Each item is a group of steps in the calc sheet:

1. **Material properties:** Table 3.1 (f_ctm, E_cm), 3.1.6 (f_cd, with α_cc from the NA: Sri Lanka 0.85), 3.2.7 (f_yd).
2. **Durability and cover:** 4.4.1, giving c_nom and d (both layers for two-way slabs).
3. **Analysis results:** the design moments and shears per arrangement, and the envelope.
4. **Bending:** 6.1 with the rectangular stress block 3.1.7. Solve for x from equilibrium (not a pre-baked K formula), so α_cc from any NA flows through. Limit x/d per 5.5(4) with the NA's k1 to k4; redistribution δ is an optional input. Then A_s,req; bar and spacing selection; A_s,prov.
5. **Minimum and maximum steel:** 9.3.1.1(1) → 9.2.1.1(1), (3); secondary steel ≥ 20 % (9.3.1.1(2)); maximum spacing s_max,slabs from the NA (Sri Lanka: 3h ≤ 300 / 3.5h ≤ 300; 2h ≤ 250 / 3h ≤ 350 near concentrated loads and maximum moment).
6. **Shear:** 6.2.2, giving V_Rd,c (NA: C_Rd,c, v_min, k1). If V_Ed > V_Rd,c, the tool flags it, explains 9.3.2 (shear reinforcement needs h ≥ 200 mm) and recommends a thicker slab. Slab shear reinforcement design is deferred.
7. **Deflection:** 7.4.2 span/effective-depth using Expressions 7.16a/b with K from the NA table (Sri Lanka Table NA.3); the 310/σ_s adjustment (7.17), capped at 1.5 per NA note 5; the 7/l_eff factor for spans > 7 m with brittle partitions. Calculated deflection (7.4.3) is a later enhancement.
8. **Cracking:** 7.3.2 minimum area; 7.3.3 control without direct calculation (Tables 7.2N/7.3N); w_max from the NA (Sri Lanka Table NA.2); the slab exemption in 7.3.3(1) where it applies.
9. **Detailing:**
   - curtailment and support reinforcement (9.3.1.2);
   - corner torsion reinforcement for two-way panels (9.3.1.3);
   - free-edge reinforcement (9.3.1.4);
   - basic anchorage and lap lengths (8.4, 8.7), showing the f_bd derivation (8.4.2).

### 8.5 Visuals for slabs

- **3D:** the slab panel or strip with supports; bottom mesh in both directions; top bars over continuous supports with their curtailment lengths; load arrows (G, Q, W) toggleable; orbit, zoom and reset view.
- **Sections:** a 1 m strip section at mid-span and at the support, showing bar size, spacing, cover and d, dimensioned.
- **Graphs:** BMD and SFD for each load arrangement plus the envelope, with the governing values labelled; a utilisation bar chart for all checks.

## 9. Page layout (decided, to be shown as a mockup before building)

The page keeps the site's navbar, breadcrumb (Home / Tools / EC2 Design Studio) and footer. Below the hero:

1. **Member selector:** tiles for Slab, Beam, Column, Footing, Wall, Pile cap… Unreleased members show "coming soon".
2. **Workspace:**
   - left column: input panel in collapsible groups;
   - right column: visual tabs (3D | Section | Diagrams);
   - under them, a results summary (each check with its utilisation and pass/fail) and a **Download PDF** button.
3. **Full calc sheet:** grouped by clause section, each group collapsible, with equations rendered.
4. **References:** documents and editions used.

## 10. Owner decisions (2026-10-19)

1. **Two-way slab moments: option (c).** The design uses the tool's own linear elastic plate analysis (EC2 5.4), validated against published plate coefficients. Alongside it, the calc sheet shows the BS 8110 coefficient method as a clearly labelled **cross-check**, with its reference (BS 8110-1:1997 Tables 3.13/3.14) and the difference in %. The cross-check never governs the design.
2. **United Kingdom: not needed now.** The owner will upload the UK National Annexes later. Until then the UK option shows as "awaiting National Annex" and cannot be selected.
3. **No Sri Lanka National Annex to EN 1990 exists.** Sri Lanka designs use the EN 1990 recommended values (Tables A1.1, A1.2(B), A1.4), and the calc sheet labels them "EN 1990 recommended values (no Sri Lanka NA to EN 1990)". The Sri Lanka EC2 annex still applies to all EC2 NDPs.
4. **Worked examples:** none supplied. The builder writes independent hand-check examples (calculated separately from the engine, with every intermediate value) and uses closed-form analysis results. A published example can be added later if the owner provides one.

**Branding update:** the new KS logo is now on the site (`images/logo/`, see `docs/brand/README.md`). The PDF calc sheet header uses `ks-logo-green-black.svg`; the app on dark surfaces uses `ks-logo-green-white.svg`.

## 11. Calls made by the designer (owner: please check)

These were not decided by the owner. They are reasonable defaults and easy to change.

- **Name:** "EC2 RC Design Studio".
- **Combination expression:** the student picks Expression 6.10 or "6.10a + 6.10b". The default is whatever the selected NA prefers; where unknown, 6.10. The calc sheet says which was used.
- **Imposed load values:** suggested from EN 1991-1-1 Table 6.2 recommended values, because no NA to EN 1991-1-1 is available. Always editable, and the calc sheet labels the source.
- **Bars:** diameters 8, 10, 12, 16, 20, 25, 32 mm; slab spacings in 25 mm steps from 75 to 300 mm. The tool proposes the lightest arrangement that passes, and the student can override it.
- **Concrete classes:** C20/25 to C50/60 in the first release.
- **One-way continuous slabs also ask for the slab width across the span.** The Sri Lanka option (c) "all spans loaded" depends on the bay area exceeding 30 m², so the tool needs it.
- **Continuous edges of a single two-way panel** are modelled as rotationally fixed, the usual single-panel idealisation, and the calc sheet states it.
- **Shear** is checked at the support face. The 6.2.1(8) reduction at distance d is shown as an optional refinement.
- **Language:** English only.

## 12. Left to the builder

- Component structure, state management and styling details within the brand tokens.
- Choosing the PDF library and the 3D helper libraries, within the constraints above.
- The numerical method for the plate solver, provided it is validated against published plate coefficients.
- The exact wording of explanations, kept short and student-friendly.
