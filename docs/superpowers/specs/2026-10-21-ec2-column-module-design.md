# EC2 RC Design Studio — Column module design

Date: 2026-10-21 · Owner: Kasun Samarasinghe · Builds on: `2026-10-19-ec2-rc-design-tool-design.md` and the beam module (`2026-10-20-ec2-beam-module-design.md`)

The owner asked to "start column design" and to carry on without questions. The calls below are mine. They follow the slab and beam conventions and the equations verified in `../standards/VERIFIED-EQUATIONS.md`, section "Column module — verified 2026-10-21".

## 1. What it does

A student designs one rectangular reinforced concrete column to EN 1992-1-1, from the design actions they got from their frame analysis. The calc sheet reads like an exam answer, the same way the slab and beam sheets do:
- one relation per line;
- combined expressions worked term by term;
- each sketch placed after the steps it illustrates;
- clause pop-ups.

The PDF report has the same parts and format as the beam report: cover, disclaimer, about, contents, inputs with a 3D view, results, calculation and references.

## 2. Scope

**In:**
- **Section:** rectangular b × h with h ≤ 4b (9.5.1(1); otherwise the tool refuses: "this is a wall, 9.6"). EC2 axes follow Figure 5.8:
  - h lies along y, b along z;
  - bending about z (moment M_z) acts across the depth h;
  - bending about y (moment M_y) acts across the depth b.
- **Member:** an isolated column of clear height l between end restraints, designed separately in each direction (5.8.9(2) first step). Each direction is braced or unbraced. The effective length l₀ comes from:
  - k₁ and k₂ through (5.15) for braced or (5.16) for unbraced, with k ≥ 0.1 applied (5.8.3.2(3) note); or
  - a Figure 5.7 case: a) l, b) 2l, c) 0.7l, d) l/2, e) l. Cases a, c and d are braced; b and e are unbraced.
- **Actions** (design values, entered by the student):
  - N_Ed (kN, compression, including the column's self-weight);
  - the first-order end moments at the top and bottom about each axis (kNm, signed: the same sign when they cause tension on the same side);
  - the ratio r_qp = M_0Eqp/M_0Ed for creep (default 0.7).
- **Imperfections:**
  - θ_i = θ₀ α_h α_m (5.1) with m = 1, and e_i = θ_i l₀/2 (5.2), in both braced and unbraced directions;
  - the l₀/400 simplification is mentioned as a note;
  - the imperfection moment N_Ed e_i is added to both end moments, in the direction of the larger one, because first-order effects include imperfections (5.8.1 definitions).
- **Creep:**
  - φ(∞, t₀) from the existing Annex B routine with h₀ = 2A_c/u;
  - φ_ef = φ(∞, t₀) r_qp (5.19);
  - φ_ef = 0 when all three conditions of 5.8.4(4) hold.
- **Slenderness:**
  - λ = l₀/i (5.14), with i = h/√12 or b/√12;
  - λ_lim = 20ABC/√n (5.13N), with A from φ_ef, B from the provided ω, and C = 1.7 − r_m;
  - r_m = 1 (C = 0.7) for unbraced directions, and when the moments come only from imperfections.
  - Second-order effects are ignored in a direction where λ ≤ λ_lim.
- **Second order, nominal curvature (5.8.8):**
  - 1/r₀ = ε_yd/(0.45d);
  - d = h − d₂ when the bars sit on the two faces across the bending direction, else d = h/2 + i_s (5.35);
  - K_r (5.36) with n_bal = 0.4 and ω from the provided bars; K_φ (5.37);
  - e₂ = (1/r) l₀²/c with c = 10;
  - M₂ = N_Ed e₂ (5.33).
- **Design moment per direction:**
  - braced: M_Ed = max{M₀₂; M_0e + M₂; N_Ed e₀}, with M_0e from (5.32);
  - unbraced: M_Ed = max{M₀₂ + M₂; N_Ed e₀};
  - in both cases e₀ = max(h/30; 20 mm) (6.1(4)).
- **Resistance:** an N–M interaction by strain compatibility (6.1, Figure 6.1). It uses:
  - a rectangular stress block λ = 0.8, η = 1.0 (3.1.7(3)), whose depth is limited to the section;
  - for x ≤ h, strains pivot about ε_cu2 at the compression face;
  - for x > h, strains pivot about ε_c2 at (1 − ε_c2/ε_cu2)h (pivot C);
  - steel σ_s = E_s ε ≤ f_yd (Figure 3.8, horizontal top branch), with every bar at its own depth;
  - the area displaced by the bars is not deducted (my call, see §3).
  - M_Rd is the moment at N = N_Ed. A_s,req is found by scaling the chosen bar arrangement until M_Rd(N_Ed) = M_Ed.
- **Biaxial bending (5.8.9):**
  - (5.38a) and (5.38b) are checked first;
  - if either fails, (5.39) is checked with a interpolated from N_Ed/N_Rd (N_Rd = A_c f_cd + A_s f_yd);
  - imperfections are included in one direction only, both ways round, and the worse case governs (5.8.9(2));
  - the e₀ floor is applied only in the uniaxial checks.
- **Bars:**
  - n_b bars on each b-face and n_h on each h-face, corners shared, so n = 2n_b + 2n_h − 4 bars of one diameter (12, 16, 20, 25, 32, 40 mm, and ≥ φ_min);
  - chosen automatically (the lightest arrangement that passes every check, ties broken by fewer bars) or entered by the student;
  - clear spacing from 8.2.
- **Detailing (9.5):**
  - φ ≥ φ_min, A_s,min (9.12N or the NA rule) and A_s,max, with the lap limit checked assuming all bars are lapped at one section;
  - link diameter ≥ max(6, φ_max/4), chosen from 8, 10, 12;
  - s_cl,tmax = min(20φ_min, b, h, 400), reduced by 0.6 within max(b, h) of a beam or slab, and at laps when φ > 14 mm (9.5.3(4));
  - ties added so that no bar is more than 150 mm from a restrained bar (9.5.3(6));
  - the compression lap length l₀ = α₆ l_b,rqd with α₆ = 1.5, using the existing anchorage routines.
- **NA values:**
  - Sri Lanka: φ_min = 12 mm; A_s,min = max(0.10 N_Ed/f_yd; 0.004 A_c); A_s,max = 0.06 A_c (vertically cast; the tool assumes this) and 0.10 A_c at laps;
  - recommended values elsewhere;
  - a custom NA gains θ₀, φ_min, the A_s,min factor, A_s,max and A_s,max at laps.

**Out** (the disclaimer and the about page say so):
- circular and L-shaped columns;
- shear in columns (lateral loads);
- the nominal stiffness and general methods (5.8.6, 5.8.7);
- frames and global second-order effects (5.8.3.3);
- loads applied between the column ends;
- walls (h > 4b);
- fire design;
- f_ck > 50 MPa.

## 3. Method and conventions (my calls)

- **Design actions entered directly.** A column's moments come from frame analysis, which is outside this tool, so the student enters N_Ed and the end moments. Cost if wrong: none (exam questions give these).
- **Imperfection added to both end moments.** This is the Concrete Centre practice: M₀₂ = |M_top or M_bot|max + N_Ed e_i and M₀₁ = r M₀₂,raw + N_Ed e_i. It is slightly conservative for braced columns.
- **λ_lim and K_r use the provided bars.** Each candidate arrangement is checked complete: ω, λ_lim, K_r, M₂, M_Ed and M_Rd. The lightest that passes is kept, so every value on the sheet belongs to the bars provided. There is no iteration to show, and no oscillation.
- **Displaced concrete not deducted.** This matches N_Rd = A_c f_cd + A_s f_yd in 5.8.9 and common design charts. Cost if wrong: an overestimate of under 1 % of N_Rd at 4 % steel.
- **Pivot C with the rectangular block.** Strains for x > h follow Figure 6.1, and the block covers the whole section once λx ≥ h. This is the textbook (Mosley and Bungey) approach.
- **Links:** spacing is a multiple of 25 mm. The reduced spacing applies over max(b, h) at both ends, and the lap zone is at the bottom.

## 4. Visuals

- **Calc sheet:**
  - an effective-length sketch (deflected shape, restraints, l and l₀) after the l₀ steps;
  - the moment distribution (M₀₁, M₀₂, M_0e, M₂, M_Ed) after the design moments;
  - an N–M interaction diagram for each direction, marking (N_Ed, M_Ed) and M_Rd, after the resistance;
  - the 5.39 curve with the design point, when biaxial bending is checked;
  - the detailing ends with the cross-section (bars, link, ties, dimensions, c_nom) and the elevation (link zones, lap at the bottom, starter bars).
- **3D:** the column, with slab stubs at the top and bottom, the bars, and links at their spacings.
- **App:** the member selector enables Column. Inputs, the results header, checks, visual tabs (section, elevation, interaction), PDF and persistence mirror the beam.

## 5. Tests

- Unit tests for each new equation against hand values: θ_i and e_i, l₀ from 5.15 and 5.16, λ_lim, K_r, K_φ, M₂, M_0e, the interaction points (pure compression, the balance point, pure bending), A_s,req, a from N_Ed/N_Rd, ties, and s_cl,tmax.
- Regression designs:
  1. a short braced column (λ < λ_lim, e₀ governs);
  2. a slender braced column (M₂ governs, single curvature);
  3. braced in double curvature (M_0e ≥ 0.4M₀₂);
  4. an unbraced column (M₀₂ + M₂);
  5. biaxial, where 5.38 fails and 5.39 governs;
  6. an over-loaded column (N_Ed > N_Rd,max), which returns a clear failure with no NaN;
  7. manual bars that fail A_s,min.
- The exam-style invariants (`exam.test`), typography and clause summaries cover the column designs.
- A sweep of about 200 columns checks that nothing throws, there is no NaN, and every pass has M_Rd ≥ M_Ed.
