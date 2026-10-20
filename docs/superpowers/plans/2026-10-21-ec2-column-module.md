# EC2 RC Column Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Column member to EC2 RC Design Studio: rectangular columns, braced or unbraced in each direction, slenderness and nominal-curvature second order, N–M interaction by strain compatibility, biaxial check and 9.5 detailing. The calc sheet, drawings, 3D view, PDF and UI work the same way as for the beam.

**Architecture:**
- A new `engine/column/` package. Its orchestrator `designColumn(input): ColumnResult` reuses materials, cover, creep and anchorage.
- `MemberResult` widens to `SlabResult | BeamResult | ColumnResult`. Every dispatch on `r.kind` gains a column branch.
- Column-specific drawings, 3D and inputs live in their own files.

**Tech Stack:** TypeScript 5.6, React 18.3, Vitest 2.1, MathJax 3.2, three 0.169, pdfmake 0.2.14 (unchanged).

**Spec:** `docs/superpowers/specs/2026-10-21-ec2-column-module-design.md`.

**Equations:** `../standards/VERIFIED-EQUATIONS.md`, section "Column module — verified 2026-10-21".

## Global Constraints

- **No AI in calculations.** Every equation used is in VERIFIED-EQUATIONS.md.
- **Units.** Inside the engine: N, mm, MPa. Shown: kN, kNm, mm², MPa.
- **Exam style.** One relation per row; `parts` for terms of a max or min; `compare` for checks. `exam.test.ts` and `typography.test.ts` cover the column examples.
- **Clause pop-ups paraphrase.** Every new reference gets a summary in `engine/report/clauses.ts`.
- **Sri Lanka NA:**
  - φ_min = 12 mm;
  - A_s,min = max(0.10 N_Ed/f_yd; 0.004 A_c);
  - A_s,max = 0.06 A_c (vertically cast), and 0.10 A_c at laps;
  - θ₀, λ_lim and s_cl,tmax as recommended.
- **Recommended values:** 8 mm; max(0.10 N_Ed/f_yd; 0.002 A_c); 0.04 A_c (0.08 A_c at laps); θ₀ = 1/200.
- **Never throws.** `designColumn` returns status 'fail' with a message instead.
- **Out of scope:** circular and L sections, column shear, the nominal stiffness method, global frames, loads between the ends, h > 4b, and f_ck > 50.
- **Commits.** Commit after each task. The build output is committed at the end.

## Review Focus

1. **N_Ed above the squash load:** a failing check "Axial resistance" naming N_Ed and N_Rd,max, no NaN, no throw. (Task 4 and Task 7 tests.)
2. **Zero moments:** M₀₂ comes from imperfections only, r_m = 1, and e₀ governs on a short column. (Task 5 test.)
3. **h/b > 4:** refused with "h is more than 4b: this is a wall (EN 1992-1-1 9.6), not a column." (Task 2 test.)
4. **Double curvature with |M₀₁| = |M₀₂|:** M_0e = 0.4M₀₂ (the floor), and C = 1.7 − r_m = 2.7. (Task 3 and Task 5 tests.)
5. **Manual bars too close or too many:** a failing step naming the clear gap and the 8.2 limit. (Task 6 test.)

---

### Task 1: Column NDPs and the materials validation split

**Files:**
- Modify: `engine/ndp/types.ts`, `recommended.ts`, `sriLanka.ts`, `custom.ts`
- Modify: `engine/slab/common.ts` (`validateMaterials` without the expression check)
- Test: `engine/ndp/ndp.test.ts`, `engine/ndp/custom.test.ts`

**Interfaces:**
- `NdpProfile` gains:
  - `theta0: number`
  - `phiMinColumn: number`
  - `asMinColumnFactor: number` (× A_c)
  - `asMaxColumn: number`
  - `asMaxColumnLap: number`
- Each new field gets a `sources` key:
  - `theta0`: 5.2(5)
  - `phiMinColumn`: 9.5.2(1)
  - `asMinColumnFactor`: 9.5.2(2), 9.12N
  - `asMaxColumn` and `asMaxColumnLap`: 9.5.2(3)
  - `lambdaLim`: 5.8.3.1(1), 5.13N
  - `sclTmax`: 9.5.3(3)
- Values:
  - RECOMMENDED: 1/200, 8, 0.002, 0.04, 0.08;
  - SRI_LANKA: 1/200, 12, 0.004, 0.06, 0.10, with NA sources.
- `CustomNa` gains `theta0`, `phiMinColumn`, `asMinColumnFactor`, `asMaxColumn`, `asMaxColumnLap`. Ranges in `validateCustom`:
  - θ₀ 1/400–1/100
  - φ_min 6–16
  - factor 0.001–0.01
  - A_s,max 0.02–0.10
  - at laps 0.04–0.12
- `customValuesGroup(c, psi, member: 'slab' | 'beam' | 'column')`: the column branch adds a 'Column detailing' info step. Callers pass `true` today: change them to `'beam'`.
- `validateMaterials(i)`: every check of `validateMaterialsAndOptions` except the expression. `validateMaterialsAndOptions` calls it.

- [ ] **Tests:**
  - `SRI_LANKA.phiMinColumn === 12`, `asMaxColumnLap === 0.10`;
  - `customFrom(SRI_LANKA).asMinColumnFactor === 0.004`;
  - `validateCustom` refuses `asMaxColumn: 0.2` with "Other National Annex: A_s,max (columns) must be between 0.02 and 0.1.";
  - `ndpBadge(RECOMMENDED, 'theta0', …)` has ref clause '5.2(5)'.
- [ ] Run (fail) → implement → full suite green → commit `feat(ec2): column NDPs`.

### Task 2: Column types, examples, validation

**Files:** Create `engine/column/types.ts`, `examples.ts`, `validate.ts`. Test `engine/column/validate.test.ts`.

**Interfaces:**
- `type ColumnAxis = 'z' | 'y'`. z: bending about z, depth h. y: bending about y, depth b.
- `type Fig57 = 'a' | 'b' | 'c' | 'd' | 'e'`
- `type AxisRestraint = { mode: 'k'; braced: boolean; k1: number; k2: number } | { mode: 'figure'; case: Fig57 }`
- `ColumnInput extends Pick<SlabCommonInput, 'na'|'customNa'|'concrete'|'fyk'|'exposure'|'workingLife'|'qualityControl'|'fireCover'|'aggregate'|'creep'>`, with:
  - `member: 'column'`
  - `b`, `h` (mm), `l` (clear height, mm)
  - `restraint: Record<ColumnAxis, AxisRestraint>`
  - `NEd` (kN)
  - `moments: Record<ColumnAxis, { top: number; bottom: number }>` (kNm)
  - `qpRatio: number`
  - `bars: { mode: 'auto' } | { mode: 'manual'; dia: number; nb: number; nh: number; link: { dia: number; spacing: number } }`
- `ColumnBar { y: number; z: number; restrained: boolean }`. Coordinates from the section centre, mm.
- `ColumnAxisDesign`, with every value in N and mm:
  - `axis`, `depth`, `width`
  - `braced: boolean`, `l0`, `i`, `lambda`, `lambdaLim`, `slender: boolean`
  - `ei`, `M01`, `M02`, `M0e`, `M2`, `e2`, `MEd`, `MEdNoImp`, `MRd`, `xRd`
  - `d`, `Kr`, `Kphi`, `phiEf`, `governs: string`
  - `curve: { N: number; M: number }[]` in kN and kNm, for drawing
- `ColumnLayout`:
  - `b`, `h`, `l`, `cnom`
  - `bars: { dia: number; nb: number; nh: number; n: number; AsProv: number; at: ColumnBar[] }`
  - `link: { dia: number; spacing: number; spacingEnd: number; endZone: number; ties: number }`
  - `lap: number`
- `ColumnResult`:
  - `kind: 'column'`, `input`, `profileLabel`, `status`, `message?`
  - `groups`, `checks`, `axes: Record<ColumnAxis, ColumnAxisDesign> | null`
  - `biaxial: { needed: boolean; a: number; ratio: number } | null`
  - `layout`, `docs`, `warnings`
- `COLUMN_EXAMPLES`. All use C30/37, f_yk 500, XC1, RH 50, t₀ 28, r_qp 0.7, auto bars.
  - `braced`: 300 × 400, l 3500; braced k1 = k2 = 0.6 both ways; N_Ed 1600; M_z top 60 / bottom −30 (double curvature); M_y 0.
  - `slender`: 300 × 300, l 6000; braced k 1.0 / 1.0; N_Ed 900; M_z 40 / 40; M_y 0.
  - `unbraced`: 400 × 400, l 4000; figure 'b' both ways; N_Ed 600; M_z 50 / 0; M_y 0.
  - `biaxial`: 350 × 350, l 4500; braced k 0.8 / 0.8; N_Ed 1200; M_z 60 / 30; M_y 45 / 20.
- `validateColumn(i)` throws InputError:
  - `validateMaterials`;
  - b, h each 150–2000 mm;
  - "h is more than 4b: this is a wall (EN 1992-1-1 9.6), not a column." (and the same message for b > 4h);
  - l 500–20000 mm;
  - N_Ed > 0 and ≤ 50000 kN ("N_Ed must be a compression force greater than 0 kN.");
  - moments finite;
  - k between 0 and 50 ("k₁ and k₂ must be 0 or more (0.1 is used below 0.1).");
  - Figure 5.7 case in a–e;
  - r_qp 0–1;
  - manual bars: dia in [12, 16, 20, 25, 32, 40], nb and nh 2–12, link dia in [8, 10, 12], spacing 50–400.

- [ ] Tests for each message (including the wall) → implement → commit `feat(ec2): column input types, examples and validation`.

### Task 3: Effective length, imperfection, creep, slenderness limit

**Files:** Create `engine/column/slenderness.ts`. Test `slenderness.test.ts`.

**Interfaces:** Every function returns `Calc<…>` with exam-style steps.
- `effectiveLength(a: { l: number; r: AxisRestraint; axis: ColumnAxis }): Calc<{ l0: number; braced: boolean }>`
  - Expected values:
    - braced, k1 = k2 = 0.6 → l0 = 0.5l·(1 + 0.6/1.05) = 0.785714 l;
    - unbraced, k1 = k2 = 1.0 → max(√6 = 2.449, 2.25) l → 2.449490 l;
    - k = 0.05 → 0.1 is used (note);
    - figure b → 2l, not braced.
- `imperfection(a: { l: number; l0: number; theta0: number }): Calc<{ thetaI: number; ei: number; alphaH: number }>`
  - Expected values:
    - l = 3500: α_h = 2/√3.5 = 1.069 → 1 (the note names the clamp);
    - l = 6000: α_h = 0.8165;
    - e_i = θ_i l₀/2.
- `phiEffective(a: { phi: number; qpRatio: number; lambda: number; M0Ed: number; NEd: number; depth: number }): Calc<number>`. Returns 0 with an info step when φ ≤ 2, λ ≤ 75 and M_0Ed/N_Ed ≥ depth.
- `slendernessLimit(a: { phiEf: number; omega: number; n: number; rm: number; braced: boolean }): Calc<{ A: number; B: number; C: number; lambdaLim: number }>`
  - Expected values:
    - φ_ef = 1.0 → A = 0.8333;
    - ω = 0.2 → B = √1.4;
    - r_m = −1 → C = 2.7;
    - an unbraced direction → C = 0.7;
    - n = 0.5 → λ_lim = 20ABC/√0.5.
- `rmOf(M01: number, M02: number): number`. Signed, with |M₀₂| ≥ |M₀₁|; 1 when M₀₂ = 0.

- [ ] Tests with the values above → implement → commit `feat(ec2): column slenderness`.

### Task 4: Section interaction (strain compatibility)

**Files:** Create `engine/column/interaction.ts`. Test `interaction.test.ts`.

**Interfaces:**
- `barPositions(a: { b; h; cover: number /* to bar centre */; nb; nh }): { y: number; z: number }[]`. n = 2nb + 2nh − 4, corners first, ordered round the perimeter.
- `type Layer = { depth: number; As: number }`, with depth from the compression face.
- `layersFor(bars, axis, b, h, barArea): Layer[]`. Projects the bars onto the bending direction and merges equal depths.
- `sectionForces(a: { x: number; D: number; width: number; layers: Layer[]; fcd: number; fyd: number; Es: number; lambda: 0.8; eta: 1; ecu2: 0.0035; ec2: 0.002 }): { N: number; M: number }`. Compression positive; M about the mid-depth.
- `resistanceAt(NEd, sec): { MRd: number; x: number } | null`. Bisection on x ∈ [1e-3, 1e6] mm, 200 iterations. Returns null when N_Ed > N(x → ∞).
- `nRdMax(sec)`: N at x → ∞. Uniform strain ε_c2: η f_cd A_c + Σ A_s · min(E_s ε_c2, f_yd).
- `interactionCurve(sec, points = 48): { N; M }[]`. From pure tension to N_Rd,max.
- `asRequired(a: { NEd; MEd; sec; shape: Layer[] /* unit areas */ }): number | null`. Bisection on a scale s ∈ [0, A_c·0.2]. Returns 0 when the concrete alone is enough, null when not reachable.
- `biaxialExponent(ratio: number): number`. Expected: 0.1 → 1, 0.4 → 1.25, 0.7 → 1.5, 0.85 → 1.75, 1 → 2. Clamped below 0.1 and above 1.
- **Hand checks** (300 × 400, 4H20 corners, d₂ = 50, C30/37, α_cc 1, f_yd 434.78):
  - pure bending M_Rd from the doubly reinforced hand calculation (2H20 per face): the tolerance is 0.5 %;
  - N_Rd,max = 1.0·20·120000 + 1256.6·400 = 2,902,640 N.
- `columnSection(input-ish)` assembles `sec` for an axis. Defined here and used in Task 7.

- [ ] Tests:
  - the N(x) monotonic sweep;
  - the two hand checks;
  - `resistanceAt(N > max)` → null;
  - `asRequired` monotonic;
  - `biaxialExponent` table → implement → commit `feat(ec2): column N–M interaction`.

### Task 5: Second order and design moments

**Files:** Create `engine/column/moments.ts`. Test `moments.test.ts`.

**Interfaces:**
- `firstOrder(a: { top: number; bottom: number; NEd: number; ei: number }): Calc<{ M01: number; M02: number; rm: number; M01raw; M02raw }>`
  - The values are in Nmm. M₀₂ ≥ 0 by convention.
  - Imperfection added to both ends: M₀₂ = |M₀₂,raw| + N_Ed e_i, and M₀₁ = r_raw|M₀₂,raw| + N_Ed e_i.
  - All zero → M₀₁ = M₀₂ = N_Ed e_i and r_m = 1.
- `curvature(a: { fyd; Es; d; n; omega; phiEf; fck; lambda }): Calc<{ Kr; Kphi; invR0; invR; beta }>`. Expected: K_r is clamped to [0, 1]; K_φ ≥ 1.
- `secondOrder(a: { invR; l0; NEd; c: 10 }): Calc<{ e2; M2 }>`
- `designMoment(a: { braced; M01; M02; M2; NEd; depth; slender }): Calc<{ M0e; e0; MEd; governs: 'M02' | 'M0e+M2' | 'M02+M2' | 'e0' }>`
  - Expected values:
    - M₀₁ = −M₀₂ → M_0e = 0.4M₀₂;
    - braced and not slender → max(M₀₂, N e₀);
    - unbraced → M₀₂ + M₂;
    - e₀ = max(h/30, 20).

- [ ] Tests → implement → commit `feat(ec2): column second order and design moments`.

### Task 6: Column detailing

**Files:** Create `engine/column/detailing.ts`. Test `detailing.test.ts`.

**Interfaces:**
- `linkDiameter(phiMax: number): number`. Smallest of [8, 10, 12] ≥ max(6, φ/4).
- `linkSpacing(a: { phiMin; b; h; phiMax }): Calc<{ scl: number; sclEnd: number; endZone: number }>`
  - s_cl = floor(min(20φ_min, min(b, h), 400)/25)·25;
  - end zone = max(b, h);
  - the reduced spacing (×0.6, floor to 25) applies at the ends, and at the laps when φ > 14.
- `restrainBars(positionsAlongFace: number[]): boolean[]`. Interval cover: the corners are restrained; every bar is ≤ 150 mm from a restrained one. Expected: [0, 100, 200, 300] → [T, F, F, T]; [0, 160, 320] → [T, T, T].
- `columnSteelLimits(a: { NEd; fyd; Ac; p }): Calc<{ AsMin; AsMax; AsMaxLap }>`
- `clearGapOk(a: { b; h; side; dia; nb; nh; minClear }): { gapB: number; gapH: number; ok: boolean }`

- [ ] Tests → implement → commit `feat(ec2): column detailing`.

### Task 7: The column orchestrator

**Files:** Create `engine/column/design.ts`, `engine/column/design.test.ts`, `engine/column/sweep.test.ts`. Modify `engine/member.ts`, `engine/report/clauses.ts`, `engine/slab/exam.test.ts` (add the column examples), `render/typography.test.ts` (if it lists designs).

**Interfaces:**
- `designColumn(input: ColumnInput): ColumnResult`
- `MemberResult` adds `ColumnResult`. `memberDepth` returns `r.layout.h` for a column.
- Groups, in order:
  - NA values (custom only);
  - materials; durability and cover;
  - "Actions" (N_Ed and the end moments, info);
  - "Slenderness about z (h = …)" and "… about y (b = …)": l₀, i, λ, imperfection, φ_ef, λ_lim, and the decision;
  - "Design moment about z" / "about y": first-order with e_i, curvature, M₂, M_Ed;
  - "Resistance about z" / "about y": d₂, bars, N_Rd,max, A_s,req, M_Rd, the check;
  - "Biaxial bending" (when b and h both carry moment or are both slender);
  - "Detailing".
- Checks:
  - "Axial resistance" (N_Ed vs N_Rd,max);
  - "Bending about z" and "Bending about y" (M_Ed vs M_Rd);
  - "Biaxial bending (5.39)" (when needed);
  - A_s,min, A_s,max.
- Auto bars:
  - candidates = dia (≥ φ_min) × nb 2..12 × nh 2..12 that fit (8.2 gap);
  - sort by area, then by n;
  - take the first that passes every check;
  - none → fail "No bar arrangement up to 40 mm bars, 12 per face passes — increase the column size or the concrete class.".
- Cover: as the beam (c_nom to links, `coverMainStep`-style check for the main bars).
- Test expectations:
  - `braced` passes;
  - λ_z < λ_lim (short) with M_Ed = max(M₀₂, N e₀);
  - `slender` gives M₂ > 0;
  - `unbraced` governs with 'M02+M2';
  - `biaxial` shows a biaxial group;
  - N_Ed = 20000 kN on 300 × 300 fails with "Axial resistance" and no NaN in any step;
  - manual 4H12 on `braced` fails A_s,min, with Sri Lanka 0.004A_c = 480 mm² > 452;
  - every pass has M_Rd ≥ M_Ed;
  - the sweep of 216 columns has no throw and no NaN.

- [ ] Tests → implement → full suite → commit `feat(ec2): column design orchestrator`.

### Task 8: Column drawings

**Files:**
- Create: `render/svg/columnSection.ts`, `render/svg/columnElevation.ts`, `render/svg/interaction.ts`, `render/columnFigures.ts`
- Modify: `render/figures.ts`
- Test: `render/columnFigures.test.ts`

**Interfaces:**
- `columnSectionSvg(r: ColumnResult): string`: concrete, the link loop, ties, bars, and the b, h and c_nom dimensions.
- `columnElevationSvg(r)`: height, slab stubs, link zones with spacings, the lap at the bottom.
- `effectiveLengthSvg(l, l0, restraint)`
- `momentSketchSvg(axis design)`
- `interactionSvg(curve, point, MRd)`
- `biaxialSvg(a, x, y)`
- `columnFigures(r): Record<groupId, GroupFigure[]>`. Each figure carries an `after` anchor. The detailing ends with the section, then the elevation.

- [ ] Tests:
  - `groupFigures(braced)` has 'Interaction diagram about z' after the resistance check;
  - the detailing's last two figures are 'Cross-section' and 'Elevation';
  - the SVGs contain no NaN → implement → commit `feat(ec2): column drawings`.

### Task 9: Column 3D

**Files:** Create `three/columnScene.ts` and `three/columnScene.test.ts`. Modify `three/scene.ts` and `ui/Viewer3D.tsx`.

**Interfaces:**
- `buildColumnScene(r, opts): Group`: the column box, slab stubs (translucent), bars (cylinders), and links at their spacing.
- `columnLabelSpecs(r)`
- `homeView` for a column: [0.6, 0.35, 1].

- [ ] Tests:
  - the mesh counts: bars = n;
  - the links count ≈ the zones' sum → implement → commit `feat(ec2): column 3D`.

### Task 10: Column UI

**Files:**
- Create: `ui/column/form.ts`, `ColumnInputs.tsx`, `ColumnWorkspace.tsx`, `useColumnDesign.ts`
- Modify: `ui/MemberSelector.tsx` (Column active), `ui/App.tsx`, `ui/ResultHeader.tsx`, `ui/VisualTabs.tsx`, `state/persist.ts`
- Test: `ui/columnWorkspace.test.tsx`

**Interfaces:**
- `ColumnForm` mirrors `ColumnInput`, with string fields.
- `toColumnInput(form)` and `COLUMN_FORM_EXAMPLES`.
- Persist key `ec2.column.v1`. `exportInputs(form, 'column')` and `importInputs(file, 'column')`.

- [ ] Tests:
  - choosing Column shows its inputs;
  - changing N_Ed updates the result;
  - an import of a beam file is refused ("This file holds beam inputs. Choose Beam above, then import it.");
  - the visual tabs show Section, Elevation and Interaction → implement → commit `feat(ec2): column UI`.

### Task 11: Column PDF

**Files:**
- Modify: `pdf/calcSheet.ts`, `pdf/frontMatter.ts`
- Test: `pdf/calcSheet.pdf.test.ts`

**Interfaces:**
- `pdfFileName(meta, 'column')` → `EC2-Column-…`
- `kindLabel` → 'Braced column', 'Unbraced column' or 'Column, braced about z, unbraced about y'.
- `memberSize` → '300 × 400 mm, l = 3.5 m'.
- A column bar mark 'nHdia (nb per b-face, nh per h-face), links Hφ @ s (s_end at ends)'.
- Inputs sections (section, restraint, actions), the disclaimer and about text for columns.

- [ ] Tests:
  - the header contains 'calculation report, braced column';
  - the inputs include 'N_Ed';
  - the file name → implement → commit `feat(ec2): column PDF`.

### Task 12: Build, browser check, docs

- [ ] Run `npm test`, `npx tsc --noEmit` and `npm run build` (the inject script).
- [ ] Browser check at 1440 and 390 px: no console errors, no sideways scroll. Exercise the column examples and the PDF.
- [ ] Write the decisions doc `docs/superpowers/plans/2026-10-21-ec2-column-module-decisions.md`.
- [ ] Commit the build `build(ec2): column module`.
