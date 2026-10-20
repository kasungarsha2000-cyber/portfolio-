# EC2 RC Beam Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Beam member to EC2 RC Design Studio: rectangular, T and L beams (single span, continuous, cantilever), designed for bending (singly or doubly reinforced), shear with links, deflection, cracking and detailing, with the same exam-style calc sheet, drawings, 3D view, PDF report and UI as the slab module.

**Architecture:** A new `engine/beam/` package with its own orchestrator `designBeam(input): BeamResult` reuses the shared engine pieces (materials, cover, combinations, beam analysis, anchorage, deflection core, crack tables). Those gain a `basis` ('strip' | 'member') so their steps print per-metre or per-member units. The renderers, 3D stage, report builder and UI widen from `SlabResult` to `MemberResult = SlabResult | BeamResult`, with beam-specific drawings and inputs in their own files.

**Tech Stack:** TypeScript 5.6, React 18.3, Vitest 2.1, MathJax 3.2 (SVG), three 0.169, pdfmake 0.2.14 — unchanged.

**Spec:** `docs/superpowers/specs/2026-10-20-ec2-beam-module-design.md` (and `2026-10-19-ec2-rc-design-tool-design.md` for project rules). Verified equations: `../standards/VERIFIED-EQUATIONS.md`, section "Beam module — verified 2026-10-20".

## Global Constraints

- No AI in calculations; every equation used is in VERIFIED-EQUATIONS.md, checked against the page image.
- Units inside the engine: N, mm, MPa. Shown: kN, kNm, kN/m (loads), mm², MPa.
- Exam style: one relation per row, combined expressions worked term by term (`parts`), checks as `compare`, every chain ending in its value; `exam.test.ts` and `typography.test.ts` must cover the beam designs.
- No verbatim standard text; clause pop-ups paraphrase (`engine/report/clauses.ts` needs summaries for every new reference — `clauses.test.ts` enforces it).
- Sri Lanka NA: β1 = 0.3 (9.2.1.2(1)), β2 = 0.3 (9.2.1.4(1)), s_t,max per the NA rule (legs ≤ 400 mm apart, no bar > 150 mm from a leg, ≤ d); other beam NDPs recommended. Custom NA must be able to set β1, β2 (added to `CustomNa`).
- The engine never throws to the UI: `designBeam` returns status 'fail' with a message.
- Out of scope: torsion, point loads, bent-up bars, axial force, deep beams (l_eff/h < 3 refused), curtailment along the span.
- Commit after each task; the build output (`ec2-design/`, host page) is committed at the end of the module.

## Review Focus

1. A deep beam (l_eff < 3h) → refused with "A beam's span must be at least 3 times its depth (5.3.1(3)); this is a deep beam." (Task 2 test.)
2. A web too thin for the shear (cot θ would be < 1) → a failing step and check naming V_Ed and V_Rd,max(cot θ = 1), no NaN anywhere. (Task 6 test.)
3. Bars that cannot fit in two layers across b_w → a failing result naming the closest arrangement and the clear spacing. (Task 5 test.)
4. A T-beam whose flange outstand b_i is 0, or h_f ≥ h → validated: h_f must be < h; b_i = 0 gives b_eff = b_w and behaves as rectangular. (Task 3 test.)
5. Wind uplift reversing the moments → top steel designed for the span hogging, no crash, both faces shown. (Task 8 test.)

---

### Task 1: Units basis for the shared engine

**Files:**
- Create: `ec2-app/src/engine/report/units.ts`
- Modify: `ec2-app/src/engine/actions/combinations.ts`, `engine/design/flexure.ts`, `engine/design/shear.ts`, `engine/design/deflection.ts`
- Test: `ec2-app/src/engine/report/units.test.ts`

**Interfaces:**
- Produces: `type Basis = 'strip' | 'member'`; `UNITS: Record<Basis, { load: string; loadTex: string; moment: string; force: string; area: string; areaTex: string }>` with strip = kN/m², `\text{kN/m}^2`, kNm/m, kN/m, mm²/m, `\text{mm}^2/\text{m}`; member = kN/m, `\text{kN/m}`, kNm, kN, mm², `\text{mm}^2`.
- `ulsCases(a & { basis?: Basis })`, `slsLoads(a & { basis?: Basis })`, `designFlexure(a & { basis?: Basis })`, `shearNoLinks(a & { basis?: Basis })`, `spanDepthCheck(a & { flangeFactor?: number; rhoBasis?: { text: string; area: number } })` — defaults keep every slab result identical.

- [ ] Step 1: tests: `ulsCases({..., basis: 'member'})` step units are `kN/m` and TeX contains `\text{kN/m}` not `^2`; `designFlexure({..., basis: 'member'})` M_Ed result unit `kNm` and title has no "per metre"; `shearNoLinks(..., basis member)` V_Rd,c unit `kN`; slab results unchanged (existing suite).
- [ ] Step 2: run, expect fail. Step 3: implement. Step 4: full suite green. Step 5: commit `refactor(ec2): units basis for shared design functions`.

### Task 2: Beam input, result types, examples, validation

**Files:**
- Create: `engine/beam/types.ts`, `engine/beam/examples.ts`, `engine/beam/validate.ts`
- Test: `engine/beam/validate.test.ts`

**Interfaces:**
- `BeamSectionInput { shape: 'rect' | 'T' | 'L'; bw: number; h: number; hf: number; b1: number }` (b1 = half clear distance to the next web, each flange side; L has one side).
- `BeamInput extends Omit<SlabCommonInput, 'h' | 'loads' | 'bars'> { member: 'beam'; kind: 'single' | 'continuous' | 'cantilever'; section; clearSpans; supportWidths; ends; endFixityNotModelled; slOption?; delta?; loads: { superimposedG: number; category; qk: number; wk: number | null }  /* kN/m */; bars: { mode: 'auto' } | { mode: 'manual'; bottom: { n; dia }; top: { n; dia }; link: { dia; legs; spacing } } }`
- `BeamResult { kind: 'beam'; input; profileLabel; status; message?; groups; checks; sections: BeamSectionDesign[]; envelope?; layout: BeamLayout; docs; warnings }`, `BeamSectionDesign { name; face; MEd; d; bars: { n; dia; layers: 1 | 2 }; comp?: { n; dia; d2 }; AsReq; AsProv; As2Req?; section: { shape; bw; h; hf; beff } }`, `BeamLayout { spans; supportWidths; section: { shape; bw; h; hf; beff }; cnom; link: { dia; legs; spacing }[] /* per span */; bottom: { n; dia; layers }; top: { atSupport; n; dia; lengthLeft; lengthRight }[]; hangers: { n; dia } }`.
- `BEAM_EXAMPLES = { single, continuous, cantilever }`: single = rect 300×500, l_n 6000, t 300/300, pins, g_k 15, q_k 12 kN/m (cat B), C30/37, f_yk 500, XC1; continuous = T bw 300, h 550, hf 150, b1 1350, 3 × 7000, t 300; cantilever = rect 300×500, l_n 2500 fixed–free, t 300.
- `validateBeam(i: BeamInput): void` (throws InputError): shape/numbers > 0; h 150–1500; bw 100–1000; T/L: 0 < hf < h, b1 ≥ 0; spans 1–6 > 0; l_eff ≥ 3h (message in Review Focus 1); loads ≥ 0 (wind any sign); plus `validateCommon`-style checks of materials (reuse).

- [ ] Steps: tests for each validation message (incl. deep beam), then implement, then commit `feat(ec2): beam input types, examples and validation`.

### Task 3: Section geometry and effective flange width

**Files:** Create `engine/beam/section.ts`; Test `engine/beam/section.test.ts`

**Interfaces:**
- `grossSection(s: { shape; bw; h; hf; beff }): { A: number; yTop: number; I: number }` (yTop = centroid depth from the top).
- `flangeWidths(a: { spans: number[]; ends; section: BeamSectionInput }): Calc<{ l0: number[]; beff: number[] }>` per span (sagging): l₀ = 0.85 l (end span), 0.7 l (interior), l (single span: l₀ = l between zero moments), cantilever: 0.15 l_adj + l₃ handled for the support; b_eff,i = min(0.2 b_i + 0.1 l₀, 0.2 l₀, b_i); b_eff = Σ + b_w ≤ b (b = b_w + Σ b_i). Steps exam-style with `parts` for b_eff,1 (and b_eff,2 for T).
- `selfWeightLine(A: number): Calc<number>` = 25 × A (kN/m), ref EN 1991-1-1 Table A.1.

- [ ] Tests: T 300/550/150, b1 1350, interior span 7000 → l₀ 4900, b_eff,i = min(0.2·1350+490, 980, 1350) = 760 → b_eff = 1820; end span 7000 → l₀ 5950 → b_eff,i = min(865, 1190, 1350) = 865 → 2030; b1 = 0 → b_eff = b_w; L-beam one side; grossSection of rect = b h, h/2, b h³/12; T values by hand. Commit.

### Task 4: Beam flexure (rectangular / T, singly / doubly reinforced)

**Files:** Create `engine/beam/flexure.ts`; Test `engine/beam/flexure.test.ts`

**Interfaces:**
- `designBeamFlexure(a: { MEd: number; b: number; bw: number; hf: number; d: number; d2: number; fcd; fyd; c: Concrete; delta: number }, p): Calc<BeamFlexure>` with `BeamFlexure { a; x; xd; xdLimit; z; AsReq; As2Req; fsc; doubly: boolean; blockInWeb: boolean; epsS; epsYd; ok; reason? }`. b = compression width (b_eff for sagging flanged, b_w otherwise), hf = flange depth in compression (0 when rectangular or hogging).
- Algorithm: block in flange if η f_cd b h_f (d − h_f/2) ≥ M (or hf = 0 → rectangular): a from the slab quadratic with b. Else web: η f_cd[(b − b_w) h_f (d − h_f/2) + b_w a (d − a/2)] = M → a. If x/d > (δ − k₁)/k₂: x = x_lim, M_lim from the same block at x_lim, A_s2 = (M − M_lim)/(f_sc (d − d₂)), f_sc = min(E_s ε_cu2 (x − d₂)/x, f_yd), A_s1 = F_c,lim/f_yd + A_s2 f_sc/f_yd. Fail if d₂/x_lim > 1 (compression steel in tension zone) or A_s1+A_s2 > 0.04 A_c.
- Steps (exam style): M_Ed; flange capacity M_f (when flanged); a (with equilibrium part); x, x/d; ductility (compare) — or the doubly branch: x_lim, M_lim, ε_sc and f_sc parts, A_s2, A_s1; steel strain; z; A_s,req. `block` data: extend `StressBlock` with optional `bf`, `hf`, `As2`, `d2` for the sketch.

- [ ] Tests: rect b 300, d 450, M 200 kNm, C30/37 SL → equals slab `designFlexure` with b 300 (A_s within 1e-9); T b 1820, hf 150, M 300 kNm → block in flange, same as rectangular b 1820; T b 600, hf 100, M 700 kNm → block in web, A_s from the hand formula; doubly: rect 300×450 (d 400, d₂ 50) M 450 kNm SL → doubly true, A_s2 > 0, f_sc = f_yd when ε_sc ≥ ε_yd; exam invariants hold. Commit.

### Task 5: Beam bar arrangement

**Files:** Create `engine/beam/bars.ts`; Test `engine/beam/bars.test.ts`

**Interfaces:**
- `BEAM_DIAMETERS = [12, 16, 20, 25, 32]`; `barsFit(n, dia, bw, sideCover, clear): boolean` where sideCover = c_nom + φ_link; `chooseBeamBars(a: { As: number; bw: number; sideCover: number; clear: (dia) => number; minBars?: 2 }): { n; dia; layers: 1 | 2; AsProv; perLayer: number } | { closest: string }` — lightest A_s,prov ≥ As, 2–(max per layer × 2) bars; second layer only when one layer cannot hold n; vertical clear gap between layers = clear(dia).
- `layerCentroid(n, dia, layers, perLayer, clear): number` — distance from the outer bar centre line to the centroid (0 for one layer).

- [ ] Tests: As 1100, bw 300, sideCover 30+8, clear 25 → 4H20 (1257) one layer; As 4000, bw 300 → two layers; As 9000, bw 200 → closest message; centroid of 6 bars in 2 layers (4 + 2) by hand. Commit.

### Task 6: Shear with links

**Files:** Create `engine/beam/shear.ts`; Test `engine/beam/shear.test.ts`

**Interfaces:**
- `designLinks(a: { VEd: number /* at d */; VEdFace: number; bw; d; fck; fcd; fyk; gammaS; AsL; gammaC; manual?: { dia; legs; spacing } }, p): Calc<{ VRdc; needs: boolean; cotTheta; VRdmax; AswsReq; AswsMin; slMax; stMax; link: { dia; legs; spacing }; VRds; ok; reason? }>`.
- Steps: V_Rd,c via `shearNoLinks(..., basis 'member')` steps; if V_Ed ≤ V_Rd,c → minimum links; else ν (6.6N), z = 0.9d, V_Rd,max(cot θ = 2.5) (6.9) as part, cot θ chosen (2.5 or from θ = ½ asin(2 V_Ed/(b_w z ν₁ f_cd)), with compare 1 ≤ cot θ), A_sw/s (6.8), ρ_w,min (9.5N) → A_sw/s,min, s_l,max (9.6N), s_t,max (9.8N or Sri Lanka rule via `p.linkLegRule: 'ec2' | 'sri-lanka'`), link chosen (8/10/12, legs 2 or 4 from s_t,max, spacing = floor to 25 mm ≤ min(s_req, s_l,max)), V_Rd,s check (compare), web crushing at the face (6.5) compare.
- NDP additions to `NdpProfile`: `nu: (fck) => number` (6.6N), `cotThetaRange: [1, 2.5]`, `rhoWMin: (fck, fyk) => number`, `beta1: number` (0.15 / 0.3), `beta2: number` (0.25 / 0.3), `linkLegRule`; sources for each; Sri Lanka values per the NA; `CustomNa` gets `beta1`, `beta2`.

- [ ] Tests: V_Ed 150 kN, b_w 300, d 450, C30/37 SL → needs links, cot θ = 2.5, A_sw/s = V/(z f_ywd 2.5) by hand, H8 2-leg spacing ≤ 0.75d = 337 → 325 or less; V_Ed 900 kN, b_w 200, d 350 → fail with "cot θ < 1" message, no NaN; V_Ed below V_Rd,c → minimum links only; Sri Lanka β1 0.3, β2 0.3 in the profile. Commit.

### Task 7: Beam serviceability

**Files:** Create `engine/beam/sls.ts`; Test `engine/beam/sls.test.ts`

**Interfaces:**
- Deflection: `beamSpanDepth(a: { system; leff; d; fck; AsReq; AsProv; fyk; brittle; bw; beff; hf }, p)` → wraps `spanDepthCheck` with `flangeFactor = beff/bw > 3 ? 0.8 : 1` and ρ = A_s,req/(b_eff h_f + b_w (d − h_f)) for flanged (b_w d rectangular), with the reason in a note.
- Cracking: `beamCrack(a: { face; bw; h; hf; beff; d; As; dia; spacing; fctm; fyk; Mqp; Ecm; phi; exposure }, p)` → Calc: A_ct and k_c (web 0.4 via 7.2; flange in tension: F_cr from the gross section at M_cr = f_ct,eff I/(h − y), k_c from (7.3)); A_s,min (7.1) compare; σ_s from the cracked T/rect elastic section (x from the quadratic incl. flange); φ*_s and s_max from Tables 7.2N/7.3N (reuse `table72`, `table73`), compare.

- [ ] Tests: flanged 0.8 factor applied when b_eff/b_w > 3 and not otherwise; cracked x for a T with NA in the flange equals rectangular b_eff; k_c for flange ≥ 0.5; σ_s by hand for a rectangular case. Commit.

### Task 8: The beam orchestrator

**Files:** Create `engine/beam/design.ts`; Test `engine/beam/design.test.ts`; Modify `engine/slab/exam.test.ts` and `render/typography.test.ts` to include beam designs.

**Interfaces:**
- `designBeam(input: BeamInput): BeamResult` (never throws). Groups in order: (na-values), materials, cover (link and main-bar cover checks), actions (self-weight line load, G_k, Q_k, W_k, ULS/SLS with basis 'member'), section (flange widths, gross section), analysis (effective spans, load arrangements, governing moments), bending per span `bending-span-i` and support `bending-support-X` (block data incl. flange), reversal top steel if uplift, shear `shear` (governing face; table of all faces in a note), deflection `deflection`, cracking `cracking`, detailing `detailing` (A_s,min/max with b_t, clear spacing, anchorage/lap, β2 at end supports with F_Ed (9.3), β1 at monolithic pinned ends, shift a_l, compression bars 15φ, link detailing).
- Checks: flexure per section, min steel, shear (V_Ed vs V_Rd,s or V_Rd,c), web crushing, deflection, cracking, bar spacing.

- [ ] Tests: the three examples pass; continuous T: hogging at B and C designed over b_w, sagging uses b_eff; high-load single span gives doubly reinforced; uplift (wk −30 kN/m on a light beam) designs top steel; deep beam refused; exam invariants and typography pass on beam designs. Commit.

### Task 9: Beam drawings and calc-sheet figures

**Files:** Create `render/svg/beamSection.ts`, `render/svg/beamMembers.ts`, `render/beamFigures.ts`; Modify `render/svg/stressBlock.ts` (flange drawn when `bf`), `render/svg/diagrams.ts` (opts.units: 'strip' | 'member'), `render/figures.ts` (dispatch on kind 'beam'); Test `render/beamFigures.test.ts`, extend `svg.test.ts`.

**Interfaces:** `beamSectionSvg(s: BeamSectionDesign, cnom, link): string` (T/rect to scale, link loop, bars per layer, compression/hanger bars, dims b_w, h, h_f, b_eff, d); `beamLoadingSvg(r)`, `beamElevationSvg(r)` (bars, link zones with "H8 @ 200, 2 legs" labels); `shearTrussSvg({ d, z, cotTheta, spacing })`; `beamFigures(r: BeamResult): Record<string, GroupFigure[]>`.

- [ ] Tests: section of the continuous example shows `b_eff = 2030` in its label and draws n bar discs; figures for every beam group are valid XML, no NaN/`<use>`/`<pattern>`; BMD labels in kNm. Commit.

### Task 10: Beam 3D

**Files:** Create `three/beamScene.ts`; Modify `three/stage.ts` (accept `MemberResult`), `ui/Viewer3D.tsx` (choose scene by kind); Test `three/beamScene.test.ts`.

**Interfaces:** `buildBeamScene(r: BeamResult, o: { showLoads }): Group` (web + flange boxes named 'slab' for the shared look, support columns 'support-i', 'bars-bottom', 'bars-top', 'bars-hanger', 'links' instanced cylinders: 4 legs per link), `beamLabelSpecs(r): LabelSpec[]`.

- [ ] Tests: number of links per span = floor(l_n / s) + 1, bars count, model length = Σ spans + supports. Commit.

### Task 11: Beam UI

**Files:** Create `ui/beam/form.ts`, `ui/beam/BeamInputs.tsx`, `ui/beam/useBeamDesign.ts`, `ui/beam/BeamWorkspace.tsx`; Modify `ui/App.tsx` (member state; Slab | Beam), `ui/MemberSelector.tsx` (Beam enabled, `onSelect`), `ui/ResultHeader.tsx`, `ui/VisualTabs.tsx`, `ui/PdfButton.tsx` (accept MemberResult); Test `ui/beamWorkspace.test.tsx`.

**Interfaces:** storage key `ec2-design-studio:beam`; `BeamForm { kind; byKind: { single; continuous; cantilever } }`, `runBeamDesign(f): BeamResult` (never throws); App keeps `member` in localStorage `ec2-design-studio:member`.

- [ ] Tests: clicking Beam shows beam inputs and a result header with bar marks like "3H20"; changing b_w recalculates; the T fields appear only for T/L; manual bars and links; NA custom panel at the bottom; switching back to Slab keeps slab inputs. Commit.

### Task 12: Beam PDF report

**Files:** Modify `pdf/calcSheet.ts`, `pdf/frontMatter.ts` (member-aware labels, inputs, about method text), Test extend `pdf/calcSheet.pdf.test.ts`.

- [ ] Tests: beam report has cover "Beam", inputs groups (Member and geometry incl. section, Materials, Loads per metre, Options, NA, 3D), figure list with beam sketches, file name `EC2-Beam-…pdf`. Commit.

### Task 13: Verify and ship

- [ ] Full suite, typecheck, build; Playwright pass at 1440 and 390 px on all three beam types (no console errors, no sideways scroll); sample beam PDF rendered and read; record rulings and checks in the decisions doc; commit build output.
