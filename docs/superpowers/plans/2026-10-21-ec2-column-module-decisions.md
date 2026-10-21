# EC2 RC Design Studio — Column module: decisions and rulings

Date: 2026-10-21. Plan: `2026-10-21-ec2-column-module.md`; spec: `../specs/2026-10-21-ec2-column-module-design.md`.

The owner asked to "start column design" and to carry on without questions. The calls below were made on the owner's behalf. Each one says what it costs if it is wrong.

## Method

- **Design actions are entered by the student**, not derived from loads: N_Ed, plus the end moments about each axis. A column's moments come from a frame analysis, which is outside the tool. Cost if wrong: none (exam questions give these).
- **Imperfection added to both end moments.** M₀₂ = |M₀₂| + N_Ed·e_i and M₀₁ = M₀₁ + N_Ed·e_i, in the direction of M₀₂, following the definition of first-order effects in 5.8.1 and the Concrete Centre's practice. This is slightly conservative for braced columns.
- **e_i from (5.1)/(5.2) in both braced and unbraced directions.** α_h comes from the clear height and m = 1. The l₀/400 simplification is shown as a note when α_h = 1.
- **Design moment:**
  - braced: max{M₀₂; M_0e + M₂; N_Ed·e₀};
  - unbraced: max{M₀₂ + M₂; N_Ed·e₀}.
  - "M₀₁ + 0.5M₂" is not checked because it can never govern (M_0e ≥ M₀₁).
- **The lightest passing arrangement is shown.** λ_lim (B) and K_r use the ω of the bars provided. Each candidate is checked complete, so every number on the sheet belongs to the bars shown. There is no iteration on the sheet, and nothing to oscillate.
- **N–M resistance by strain compatibility:**
  - rectangular block (λ = 0.8, η = 1), limited to the section;
  - strains pivot about ε_cu2, or about ε_c2 at 3h/7 once x > h (Figure 6.1);
  - steel E_s·ε ≤ f_yd;
  - the area displaced by the bars is not deducted (the same as N_Rd in 5.8.9).
  - N_Rd,max is the largest N over x (the uniform-strain limit, or a little above it).
- **Biaxial bending:**
  - the imperfection is taken in one direction only, both ways round, and the worse result governs (5.8.9(2));
  - the e₀ floor is applied only in the uniaxial checks;
  - M₂ is kept in both directions, as the nominal curvature method gives it (conservative).
- **Detailing:**
  - the tool assumes the column is cast vertically (Sri Lanka A_s,max = 0.06A_c);
  - the lap check assumes every bar is lapped at one section (2A_s ≤ A_s,max,lap);
  - links close to 0.6 s_cl,tmax over max(b, h) at the top, and over the larger of that and the lap at the bottom when φ > 14 mm;
  - cross-ties are spread evenly so that no bar is more than 150 mm (centre to centre) from a held bar;
  - the compression lap is l₀ = 1.5 l_b,rqd.

## Rulings made during the build (from the ledger)

- **The red step on Task 3 was seen only as a missing module.** The tests carry hand values.
- **N_Rd,max is the supremum over x up to 10⁹·D.** The plan's x → ∞ value is a lower bound.
- **1/r is shown per metre** (d in m) so the numbers read cleanly; e₂ divides by 1000.
- **Held bars are chosen evenly**, not greedily from one corner, so the ties are symmetric.
- **MemberResult was widened together with the UI and PDF branches**, so the code type-checks at every commit.
- **The sweep covers 144 columns** (the plan said 216). The same axes are covered, and it runs in about 8 s.
- **creepCoefficient takes a member's own h₀ working.** The beam now shows 2·b_w·h/(2(b_w + h)) instead of the slab's 1 m strip. This fixes a display error in the beam sheet.
- **The biaxial result carries the governing M_Edz and M_Edy**, so the figure needs no parsing.
- **linkLevels lives in engine/column/detailing.ts** and is shared by the elevation and the 3D model.

## A fix outside the column

- **PDF section headings were being left alone at the foot of a page, in every member's report.** This was a regression from the banded headings (one-cell tables): the keep-with-next rule always saw the heading's own text and never fired.
  - The rule now looks past that text and past the calculation table's head row.
  - It compares the room left on the page with the first row's estimated height, which is carried in the heading's id (pdfmake passes only a few node fields to pageBreakBefore).
  - A scan of 9 sample PDFs (slabs, beams, columns) finds no orphaned heading.

## Not verified

- **The 3D column was not seen rendered.** The browser pane was hidden, so WebGL did not draw. Its geometry is covered by the 3D tests, and the page was opened in the owner's Chrome.
- **There has been no independent whole-branch review yet.** The executing-plans skill asks for a fresh reviewer, and this session does not start sub-agents unasked.
