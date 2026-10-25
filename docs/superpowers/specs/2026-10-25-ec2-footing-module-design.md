# EC2 RC Design Studio — Footing module design

Date: 2026-10-25 · Owner: Kasun Samarasinghe · Builds on: `2026-10-19-ec2-rc-design-tool-design.md` (goal 2.4, "Pad and strip footings")

The owner asked to "continue the things you haven't done". Footings are next in the spec's release order. The calls below are mine. They follow the slab, beam and column conventions and the equations verified in `../standards/VERIFIED-EQUATIONS.md`, section "Footing module — verified 2026-10-25".

## 1. What it does

A student designs one reinforced concrete pad footing (under a column) or strip footing (under a wall) to EN 1992-1-1, from characteristic loads, as the project spec asks. The calc sheet, sketches, 3D view and PDF follow the same exam-answer style as the other members.

## 2. Scope

**Footing types:**
- **Pad:** L × B in plan and depth h, under a rectangular column c_x × c_y at the centre.
- **Strip:** width B and depth h under a wall of thickness t, designed per metre length.

**Actions:**
- characteristic G_k and Q_k from the column or wall (kN for a pad; kN/m for a strip), with the use category;
- optional characteristic moments from G and Q:
  - pad: about both axes;
  - strip: about the wall's axis;
- the base's own weight (25 kN/m³);
- soil cover above the base (depth and unit weight, default 18 kN/m³);
- ULS by 6.10, or the less favourable of 6.10a/6.10b (the one giving the larger axial force), as for the column.

**Bearing:**
- The student enters the design bearing resistance σ_Rd (kPa). EN 1997 is out of scope, as the project spec says.
- The tool works out the ULS ground pressure with the eccentricity e = M/N and checks σ_max ≤ σ_Rd.
- The whole base must stay in compression (|6e_x/L| + |6e_y/B| ≤ 1). Otherwise the tool refuses with a message to enlarge the base.

**Bending:**
- The design moment is taken at the face of the column or wall, in each direction.
- It comes from the net upward pressure of the column or wall load only, since the base and soil weights balance their own reaction.
- Steel is designed per direction with the existing flexure routine, over the full width.
- The lightest bar size and spacing that pass are chosen, or the student enters their own.
- For pads, d is the mean of the two layers.

**Shear:**
- beam shear at d from the face, against V_Rd,c (6.2.a/6.2.b) over the full width.
- **Pad punching (6.4):**
  - at the column face, v_Ed = βV_Ed/(u₀d) ≤ v_Rd,max (6.53);
  - at perimeters a from the column face up to 2d (6.4.4(2)): V_Ed,red = V_Ed − ΔV_Ed (6.48) and v_Ed from (6.49), or from (6.51) with k from Table 6.1 and W(a) when there is a moment;
  - each checked against v_Rd = v_Rd,c·2d/a (6.50), with the governing a reported.
  - v_Rd,max is 0.5ν·f_cd for Sri Lanka (as the NA prints it) and 0.4ν·f_cd for the recommended values.

**Detailing (9.8.2):**
- φ ≥ φ_min (Sri Lanka 10 mm; recommended 8 mm).
- Anchorage at x = h/2 from the edge: F_s = R·z_e/z_i (9.13), with e = 0.15b and z_i = 0.9d. The available straight length (x − cover) is compared with l_bd for σ_sd = F_s/A_s.
- Minimum steel (9.2.1.1 via 9.3.1.1) and maximum spacing (9.3.1.1(3)).
- Strip footings: distribution steel ≥ 20 % (9.3.1.1(2)).

**Cover:**
- durability (4.4.1), plus c_nom ≥ 40 mm on blinding or ≥ 75 mm cast against soil (4.4.1.3(4));
- the student picks blinding or soil.

**Out** (the disclaimer and the about page say so):
- EN 1997: the bearing resistance, settlement and sliding;
- eccentric column positions, and combined or piled foundations (pile caps come later);
- uplift and tension in the top face;
- punching shear reinforcement (the tool asks for a deeper base instead);
- crack widths by calculation;
- the column's starter bars.

## 3. Method and conventions (my calls)

- **Bearing is checked with the STR combination (EN 1990 Table A1.2(B)).** The student's design bearing resistance is meant to match their EN 1997 design approach. Cost if wrong: for DA1 combination 2 the loads would be lower, so this is conservative.
- **Net pressure for bending and shear excludes the base and soil weights**, which is standard practice.
- **Punching perimeters:** a runs from 0.1d to 2d in 40 steps, and the lowest margin is reported. This follows 6.4.4(2), "within 2d".
- **No punching or shear reinforcement:** a failing check asks for a deeper base.

## 4. Visuals

- the plan with the column and the bars in both directions;
- the section with the pressure diagram;
- the cantilever and moment sketch at the face;
- the punching perimeters in plan (u₀, the critical u, and 2d);
- the anchorage sketch after Figure 9.13;
- **3D:** the base, a column stub (or wall), the bars in both layers, and the soil cover shown see-through.

## 5. Tests

- Unit tests per equation, with hand values.
- **Regression designs:**
  1. a square pad with a concentric load;
  2. a rectangular pad with a moment about one axis;
  3. a pad where punching governs (thin base);
  4. a pad that fails bearing;
  5. a pad with the whole base not in compression (refused);
  6. a strip footing.
- The exam-style invariants, typography and clause pop-ups cover the footing sheets.
- A sweep of about 100 footings checks for no throw and no NaN.
