# EC2 RC Design Studio — Beam module design

Date: 2026-10-20 · Owner: Kasun Samarasinghe · Builds on: `2026-10-19-ec2-rc-design-tool-design.md` (goal 2.2, "Beams (rectangular and flanged, continuous)")

The owner asked to "go for the beam design" without further questions. The calls below are mine; they follow the slab module's conventions and the original spec.

## 1. What it does

A student designs one reinforced concrete beam to EN 1992-1-1, and the calc sheet reads like an exam answer, exactly as the slab module does: one relation per line, combined expressions worked term by term, sketches before the steps that use them, clause pop-ups, an exam-style PDF report (cover, disclaimer, about, contents, figures, inputs with a 3D view, results, calculation, references).

## 2. Scope

**In:**
- Beam types: single span (pinned or fixed ends), continuous (2–6 spans, any end pinned, fixed or free), cantilever.
- Sections: rectangular, T and L (flange at the top). The effective flange width follows 5.3.2.1 with l₀ from Figure 5.2.
- Loads per metre run: self-weight (from the section, 25 kN/m³), superimposed permanent g_k, imposed q_k with its use category (ψ factors), optional wind w_k (kN/m, either sign). Same combinations engine as slabs (6.10 or 6.10a/b; NA load arrangements; optional redistribution δ).
- Bending: span (sagging) and support (hogging) sections. The flange is in compression in the spans and in tension over supports, where the web width is used. The stress block may fall in the flange (rectangular with b_eff) or in the web (T-section). When x/d exceeds the ductility limit, compression steel is designed (doubly reinforced) with its stress from the strain diagram. The steel strain check applies as for slabs.
- Bars: n bars of one diameter (12–32 mm) per face in one or two layers, chosen automatically (lightest that fits with the 8.2 clear spacing), or entered by the student.
- Shear: V_Rd,c (6.2.2) first; where links are needed, the variable strut inclination method (6.2.3) is used, with cot θ = 2.5 if V_Ed ≤ V_Rd,max(2.5), otherwise θ from V_Ed = V_Rd,max, and a failure if cot θ < 1. A_sw/s comes from 6.8, the minimum from 9.5N. Spacing must not exceed s_l,max (9.6N); legs from s_t,max (9.8N, or the Sri Lanka rule); the web crushing check is 6.5. Links are chosen automatically (8, 10, 12 mm, 2 or 4 legs, spacing a multiple of 25 mm) or entered.
- Serviceability:
  - deflection by span/effective depth (7.4.2) with the 0.8 factor for b_eff/b_w > 3 and the 7/l_eff factor for long spans;
  - cracking without direct calculation (7.3.3): A_s,min from 7.1, with k_c = 0.4 for the web and (7.3) for a flange in tension, and bar size or spacing from Tables 7.2N/7.3N with σ_s from the cracked elastic section (T or rectangular) under the quasi-permanent load.
- Detailing:
  - A_s,min (9.1N, with b_t = web width when the flange is in compression) and A_s,max;
  - clear spacing (8.2);
  - anchorage and laps (8.4, 8.7);
  - bottom steel at end supports ≥ β2 of the span steel (9.2.1.4), with the anchorage force from 9.3;
  - top steel for partial fixity ≥ β1 of the span moment at monolithic pinned ends (9.2.1.2(1));
  - the shift rule a_l = z(cot θ − cot α)/2 (9.2);
  - compression bars restrained by links at ≤ 15φ (9.2.1.2(3));
  - ρ_w, s_l,max and s_t,max (9.2.2).

**Out (the disclaimer and the about page say so):**
- torsion;
- point loads (a later release);
- bent-up bars;
- prestress and axial force;
- deep beams (l/h < 3, which the tool refuses: 5.3.1(3));
- deflection by calculation;
- crack widths by calculation;
- fire design;
- the curtailment of bars along the span (all bottom bars run the full span and top bars run to where the hogging envelope ends, plus a_l and l_bd, as for slabs).

## 3. Method and conventions (my calls)

- **Shear section:** links are designed for V_Ed at d from the face of the support (6.2.1(8) allows this for uniformly loaded members). V_Rd,max and 6.5 use V_Ed at the face. Both values are shown. Cost if wrong: none (both are standard).
- **Cover:** c_nom is to the links, with c_min,b = link diameter. A second check confirms that the main bars' cover (c_nom + φ_link) meets c_min,b(main) + Δc_dev. d = h − c_nom − φ_link − φ/2 for one layer, or to the centroid of two layers (vertical clear gap = max(φ, d_g + 5, 20)).
- **Deflection ρ for flanged sections:** ρ = A_s,req/A_c,eff with A_c,eff the concrete above the centroid of the tension steel, b_eff·h_f + b_w(d − h_f) (Concise Eurocode 2 practice), with the 0.8 factor where it applies. Cost if wrong: l/d limit somewhat off for wide flanges, conservatively with the 0.8 factor.
- **Doubly reinforced:** M_lim at x = x_lim. A_s2 = (M − M_lim)/(f_sc(d − d₂)) with f_sc = min(E_s ε_sc, f_yd). A_s1 = M_lim/(f_yd z_lim) + A_s2 f_sc/f_yd. The compression bars are the top (or bottom) bars of the opposite face; at least 2 bars are provided as hanger bars anyway.
- **Analysis:** the existing beam stiffness solver and load arrangements, with line loads (N/mm). Moments in kNm, shears in kN, steel in mm².
- **Units:** the shared design functions gain a `basis` ('strip' per metre width for slabs, 'member' for beams) so steps print kNm/m or kNm, mm²/m or mm², kN/m² or kN/m as appropriate.

## 4. Visuals

- Cross-sections drawn to scale: concrete with stipple (T or rectangular with b_eff), the link drawn as a rounded loop, main bars in their layers, compression or hanger bars, and dimensions b_w, h, h_f, b_eff, d, c_nom.
- In the calc sheet: loading on the beam, effective span, BMD/SFD (kNm, kN), stress block (with the flange), the shear sketch (truss with θ and z) and the elevation with bars and link zones.
- 3D: web and flange, support columns, bottom and top bars, links at their spacing.
- The member selector enables Beam; the inputs, results header, checks, PDF and persistence mirror the slab module.

## 5. Tests

Unit tests per new equation against hand values; regression designs:
1. a simply supported rectangular beam, singly reinforced, with minimum links;
2. the same with a high load (links designed, cot θ < 2.5);
3. a T-beam with the stress block in the web;
4. a doubly reinforced section;
5. a continuous T-beam (hogging over supports, β1/β2 detailing);
6. a cantilever.

Exam-style invariants (exam.test) and typography (no raw underscores) run on the beam designs too.
