# EC2 RC Footing Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Footing member: pad footings under a rectangular column and strip footings under a wall, from characteristic loads. It covers bearing against the student's design bearing resistance, bending at the face, beam shear, punching (6.4), anchorage (9.8.2.2) and detailing, with the same calc sheet, drawings, 3D, PDF and UI as the other members.

**Architecture:** A new `engine/footing/` package with `designFooting(input): FootingResult`. It reuses materials, cover, `designFlexure`, `shearNoLinks`, `slabSteelLimits`, `slabMaxSpacing`, `spacingFor` and `anchorage`, with `basis: 'member'` so the units print per footing. `MemberResult` gains `FootingResult` in Task 9, together with the UI and PDF branches.

**Tech Stack:** unchanged.

**Spec:** `docs/superpowers/specs/2026-10-25-ec2-footing-module-design.md`.

**Equations:** `../standards/VERIFIED-EQUATIONS.md`, "Footing module — verified 2026-10-25", plus the slab entries for 6.2.2 and the minimum steel.

## Global Constraints

- **No AI in calculations.** Every equation is verified. The pressure statics (σ = N/A(1 ± 6e/L)) are shown in full.
- **Units.** N and mm inside. Shown in kN, kNm, kPa (= kN/m²) for pressures, mm, mm².
- **Exam style.** `parts` for terms of a max or min; `compare` for checks. exam/typography/clauses tests cover the footing.
- **Sri Lanka NA:** φ_min = 10 mm (9.8.2.1(1)); v_Rd,max = 0.5ν·f_cd (6.4.5(3), as printed); k₁ = 40 mm and k₂ = 75 mm (4.4.1.3(4)).
- **Recommended values:** φ_min = 8 mm; v_Rd,max = 0.4ν·f_cd; k₁ = 40 mm and k₂ = 75 mm.
- **Never throws:** `designFooting` returns status 'fail' with a message instead.
- **Commits.** Commit after each task. The build is committed at the end.

## Review Focus

1. **Base partly lifting off** (|6e_x/L| + |6e_y/B| > 1): refused with "Part of the base would lift off the ground (the load is outside the middle third): make the base larger." (Task 2 test.)
2. **A thin base where punching fails at a < 2d:** the governing perimeter is reported and the check fails, with no NaN at a → 0. (Task 4 test.)
3. **A column as wide as the base** (c ≥ L): refused with "The column must be smaller than the base in both directions." (Task 1 test.)
4. **A zero cantilever on a strip:** a wall as wide as the strip is refused, as in 3. (Task 1 test.)
5. **Cast against soil:** c_nom ≥ 75 mm governs the depth and d. (Task 5 test.)

---

### Task 1: NDPs, types, examples, validation

**Files:**
- `engine/ndp/{types,recommended,sriLanka,custom}.ts`
- `engine/footing/{types,examples,validate}.ts`
- tests

**Interfaces:**
- `NdpProfile` gains:
  - `vRdMaxPunch: number` (factor on ν·f_cd: rec. 0.4, SL 0.5; source 6.4.5(3));
  - `phiMinFooting: number` (8 / 10; 9.8.2.1(1));
  - `coverGround: { k1: number; k2: number }` (40 / 75; 4.4.1.3(4)).
- `CustomNa` gains the same, with ranges 0.3–0.6, 6–16, 20–60 and 50–100.
- `FootingInput extends Pick<SlabCommonInput, 'na'|'customNa'|'concrete'|'fyk'|'exposure'|'workingLife'|'qualityControl'|'fireCover'|'aggregate'|'creep'>`, with:
  - `member: 'footing'`, `kind: 'pad' | 'strip'`
  - `L`, `B`, `h` (mm; strip: B is the width, L is unused)
  - `column: { cx: number; cy: number }` (strip: cx = wall thickness)
  - `cast: 'blinding' | 'soil'`
  - `soil: { cover: number /* mm */; gamma: number /* kN/m³ */ }`
  - `sigmaRd: number` (kPa)
  - `loads: { Gk; Qk; category; expression; moments: { gx; qx; gy; qy } }` (kN, kNm; strip per metre, moment about the wall axis = gx/qx)
  - `bars: { mode: 'auto' } | { mode: 'manual'; diaX; sX; diaY; sY }`
- `FOOTING_EXAMPLES`. All use C30/37, f_yk 500, XC2, Sri Lanka, cast on blinding, soil cover 500 mm at 18 kN/m³, auto bars.
  - `pad`: 2200 × 2200 × 500, column 400 × 400, G_k 900, Q_k 400 (cat B), σ_Rd 300 kPa.
  - `padMoment`: 2800 × 2000 × 550, column 400 × 300, G_k 700, Q_k 300, M gx 60 / qx 30, σ_Rd 300.
  - `strip`: B 1200, h 400, wall 230, G_k 150, Q_k 60 kN/m, σ_Rd 250.
- `validateFooting` throws:
  - L, B 500–8000;
  - h 200–2000;
  - c < L and c < B ("The column must be smaller than the base in both directions." / "The wall must be narrower than the strip.");
  - loads ≥ 0 and G_k + Q_k > 0;
  - σ_Rd 25–2000 kPa;
  - soil cover 0–5000 mm, γ 10–25;
  - `validateMaterials`;
  - manual bars: dia in [10, 12, 16, 20, 25, 32], spacing 75–400.

- [ ] Tests → implement → commit `feat(ec2): footing NDPs, types, examples, validation`.

### Task 2: Actions and bearing pressure

**Files:** `engine/footing/bearing.ts` and its test.

**Interfaces:**
- `footingActions(input, p): Calc<{ NEd: number; Mx: number; My: number; combination: '6.10' | '6.10a' | '6.10b'; Wbase: number; Wsoil: number; Ntot: number }>`
  - NEd, Mx and My are the column or wall loads at ULS, in N and Nmm.
  - Ntot = NEd + γ_G·(W_base + W_soil).
  - The combination is chosen as for the column (the larger N).
- `bearing(a: { Ntot; Mx; My; L; B; sigmaRd; kind }): Calc<{ ex; ey; sigmaMax; sigmaMin; ok: boolean }>`
  - Steps: e_x = M_x/N, e_y = M_y/N, the kern check |6e_x/L| + |6e_y/B| ≤ 1, and σ_max/min = N/(LB)·(1 ± 6e_x/L ± 6e_y/B) in kPa.
  - The compare is σ_max ≤ σ_Rd.
  - Strip: per metre, with B only.
  - Outside the kern: throws InputError (Review Focus 1).
- `netPressure(a): (x: number, y: number) => number`: the ULS pressure from the column load only, in N/mm² at a plan point (x along L from the centre).

- [ ] Tests:
  - pad concentric: σ = N_tot/(LB);
  - padMoment: σ_max and σ_min by hand;
  - kern refusal;
  - strip per metre → implement → commit.

### Task 3: Bending at the face and bars

**Files:** `engine/footing/flexure.ts` and its test.

**Interfaces:**
- `faceMoment(a: { net; L; B; c; dir: 'x' | 'y' }): Calc<{ M: number; cant: number }>`
  - The cantilever is cant = (L − c_x)/2 for x.
  - M = ∫ net·(s − face) over the cantilever and the full width. It is integrated numerically (Simpson, 64 strips) and shown as M = σ_avg·B·cant²/2 for a uniform pressure, with the trapezoid working otherwise.
- `footingBars(a: { MEd; width; d; h; c; p; fyk; fcd; fyd; dia?; s?; aggregate }): Calc<{ AsReq; dia; spacing; AsProv; ok }>`
  - Uses `designFlexure` (basis 'member') plus limits (`slabSteelLimits`), `slabMaxSpacing(h, 'main')` and `spacingFor`, over the diameters [10, 12, 16, 20, 25] (≥ φ_min). The lightest A_s wins.

- [ ] Tests:
  - pad concentric: M = σ·B·a²/2 by hand;
  - bars meet A_s,req and the limits → implement → commit.

### Task 4: Shear and punching

**Files:** `engine/footing/shear.ts` and its test.

**Interfaces:**
- `beamShear(a: { net; L; B; c; d; dir; AsL; fck; p }): Calc<{ VEd; VRdc; ok }>`. V_Ed is the net pressure beyond d from the face, over the full width; it is 0 when d ≥ cant, with an info step.
- `punching(a: { net; NEd; M; cx; cy; d; rho; fck; fcd; p; L; B }): Calc<{ u0; vEd0; vRdMax; crit: { a; u; vEd; vRd } ; ok }>`
  - u₀ = 2(c_x + c_y);
  - u(a) = 2(c_x + c_y) + 2πa;
  - ΔV_Ed = net pressure × (c_x·c_y + 2a(c_x + c_y) + πa²);
  - β (6.51) with k from Table 6.1 (interpolated, c₁ parallel to the moment) and W(a);
  - a ∈ [0.1d, 2d] in 40 steps; the governing a has the largest v_Ed/v_Rd;
  - a perimeter beyond the base edge is clipped: stop at the base.

- [ ] Tests:
  - u, ΔV and v_Rd by hand at a = 2d and at a = d;
  - k(c₁/c₂) interpolation;
  - thin base fails;
  - no NaN → implement → commit.

### Task 5: Detailing and cover

**Files:** `engine/footing/detailing.ts` and its test.

**Interfaces:**
- `footingCover(a: { cv: number; cast; p }): Calc<number>`: the larger of the durability c_nom and k₁ or k₂.
- `anchorage913(a: { net; L; B; c; d; h; cover; As; dia; fctd; fyd }): Calc<{ Fs; lb; lbd; ok }>`
  - x = h/2;
  - R = pressure resultant within x of the edge;
  - z_e = distance from R to the line at 0.15c inside the column face;
  - z_i = 0.9d;
  - F_s = R·z_e/z_i;
  - σ_sd = F_s/A_s ≤ f_yd, and l_bd from `anchorage` with σ_sd;
  - l_b = x − cover; ok when l_b ≥ l_bd.
- φ ≥ φ_min; strip distribution steel ≥ 0.2 A_s,main.

- [ ] Tests → implement → commit.

### Task 6: Orchestrator

**Files:** `engine/footing/design.ts`, its tests and a sweep. Clause notes; add the footing to exam, clauses and typography.

**Interfaces:**
- `designFooting(input): FootingResult`
- `FootingResult`:
  - `kind: 'footing'`, `input`, `profileLabel`, `status`, `message?`
  - `groups`, `checks`, `docs`, `warnings`
  - `actions: { NEd; Mx; My; Ntot; combination }`
  - `pressure: { sigmaMax; sigmaMin; ex; ey }`
  - `layout: { kind; L; B; h; cx; cy; cnom; x: { dia; spacing; d; n }; y: { dia; spacing; d; n } }`
  - `punching: { a; u } | null`
- Groups:
  - materials; cover; actions;
  - bearing;
  - bending-x; bending-y (pad) or bending (strip);
  - shear;
  - punching (pad);
  - detailing.
- Checks:
  - bearing; bending-x/y; shear-x/y;
  - punching-face; punching;
  - anchorage-x/y; as-min.

- [ ] Tests: the three examples pass; the thin pad fails punching; bearing failure; the strip has no punching group → implement → commit.

### Task 7: Drawings

**Files:** `render/footingFigures.ts`, `render/svg/footing.ts`; dispatch from `groupFigures`.

**Interfaces:** figures after their steps:
- the pressure diagram after the bearing check;
- the cantilever and moment sketch after the face moment;
- the punching plan after the governing perimeter;
- the anchorage sketch after F_s;
- the detailing ends with the plan and the section.

- [ ] Tests: valid XML, no NaN; which figure goes where → implement → commit.

### Task 8: 3D

**Files:** `three/footingScene.ts` and its test; dispatch.

**Interfaces:** the base, a column stub (or wall), the bottom bars in two layers, soil cover shown see-through, and labels.

- [ ] Tests: bar counts per direction → implement → commit.

### Task 9: UI and PDF

**Files:**
- `ui/footing/*`
- `MemberSelector` (Footing active), `App`, `ResultHeader`, `VisualTabs`, `Viewer3D`
- `pdf/calcSheet.ts` and `frontMatter.ts`
- `MemberResult`

**Interfaces:** the same patterns as the column (form, normalise, run, workspace, storage key `ec2-design-studio:footing`, export and import as 'footing').

- [ ] Tests:
  - choosing Footing shows its inputs;
  - changing G_k recalculates;
  - the PDF header says "pad footing";
  - the file name `EC2-Footing-…` → implement → commit.

### Task 10: Build, browser check, docs

- [ ] Run the suite, tsc and the build.
- [ ] Browser check at 1440 and 390 px, with the 3D viewed.
- [ ] Check the PDF pages.
- [ ] Write the decisions doc; update the page and tools copy.
- [ ] Commit the build.
