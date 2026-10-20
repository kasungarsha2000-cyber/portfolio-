// What the calc sheet's references point to, for the clause pop-ups: a short plain-English summary written for this tool
// and the equations or values the tool uses. The standards' own wording is BSI/CEN copyright and is not reproduced.
// No page numbers: they differ between printings and editions, so the clause, table or expression number is the pointer.
import { DOCS } from './docs';
import type { DocId, Ref } from './types';

export interface ClauseNote {
  title: string;
  summary: string;
  /** the equation(s) as the tool uses them (TeX), one relation set per entry */
  tex?: string | string[];
}

type Key = `${DocId}|${string}`;

/** Clause-level notes, keyed `doc|clause` (clause as cited, e.g. 6.2.2(1)). */
const CLAUSES: Record<Key, ClauseNote> = {
  // ---------- EN 1990 ----------
  'EN1990|4.1.1': { title: 'Classification of actions', summary: 'Actions are grouped by how they vary in time: permanent actions G (self-weight, finishes), variable actions Q (imposed loads, wind) and accidental actions.' },
  'EN1990|6.4.3.2(3)': { title: 'Combinations of actions for persistent and transient design situations', summary: 'The ultimate limit state design load combines the permanent actions with one leading variable action at full value and the others reduced by ψ₀. Either Expression 6.10, or the less favourable of 6.10a and 6.10b, may be used, as the National Annex decides.' },
  'EN1990|6.5.3(2)': { title: 'Combinations of actions for serviceability', summary: 'Three serviceability combinations: characteristic (irreversible effects), frequent and quasi-permanent (long-term effects such as creep, deflection and cracking).' },
  'EN1990|A1.2.2': { title: 'Values of ψ factors (buildings)', summary: 'Gives the combination factors ψ₀, ψ₁ and ψ₂ for each category of imposed load, and for snow and wind, used to reduce accompanying variable actions.' },
  'EN1990|A1.3.1(4)': { title: 'Design values of actions, set B (STR)', summary: 'Partial factors for structural (STR) verifications: γ_G,sup and γ_G,inf for permanent actions, γ_Q for variable actions, and the reduction factor ξ used with Expression 6.10b.' },
  // ---------- EN 1991-1-1 ----------
  'EN1991-1-1|3.3.2(1)': { title: 'Imposed loads on roofs combined with snow or wind', summary: 'On roofs, particularly category H roofs, the imposed load need not be applied together with snow or wind, so each may be taken on its own.' },
  'EN1991-1-1|5.2.1': { title: 'Self-weight of construction elements', summary: 'Self-weight is worked out from the nominal dimensions and the characteristic (mean) density of the material.' },
  'EN1991-1-1|6.3.1.2(1)P': { title: 'Imposed loads on floors, balconies and stairs', summary: 'Characteristic imposed loads q_k (uniform, kN/m²) and Q_k (concentrated, kN) by use category; the tool uses the recommended values.' },
  'EN1991-1-1|6.3.1.2(8)': { title: 'Movable partitions', summary: 'The weight of movable partitions may be allowed for as an extra uniform imposed load, chosen by the partition weight per metre run.' },
  'EN1991-1-1|6.3.4.2(1)': { title: 'Roofs of category H', summary: 'Imposed loads on roofs not accessible except for normal maintenance and repair.' },
  // ---------- EN 1992-1-1 ----------
  'EN1992-1-1|2.4.2.4(1)': { title: 'Partial factors for materials', summary: 'Partial factors γ_C for concrete and γ_S for reinforcement at the ultimate limit state, for persistent and transient situations.' },
  'EN1992-1-1|3.1.2': { title: 'Concrete strength', summary: 'Concrete is specified by its characteristic cylinder strength f_ck (and cube strength); the strength and stiffness properties used in design follow from the strength class.' },
  'EN1992-1-1|3.1.3(4)': { title: 'Elastic deformation: Poisson’s ratio', summary: 'Poisson’s ratio may be taken as 0.2 for uncracked concrete and 0 for cracked concrete.' },
  'EN1992-1-1|3.1.6(1)P': { title: 'Design compressive strength', summary: 'The design compressive strength is the characteristic strength reduced by α_cc (long-term and loading effects, a National Annex value) and divided by γ_C.' },
  'EN1992-1-1|3.1.6(2)P': { title: 'Design tensile strength', summary: 'The design tensile strength is the 5 % characteristic tensile strength multiplied by α_ct and divided by γ_C.' },
  'EN1992-1-1|3.1.7(3)': { title: 'Rectangular stress distribution', summary: 'The concrete compression zone may be replaced by a rectangular stress block of depth λx and uniform stress ηf_cd.' },
  'EN1992-1-1|3.2.2(3)P': { title: 'Reinforcing steel: yield strength range', summary: 'The design rules of EN 1992-1-1 apply to reinforcement with a characteristic yield strength from 400 to 600 MPa; a National Annex may set a lower upper limit.' },
  'EN1992-1-1|3.2.7(2)': { title: 'Design assumptions for reinforcement', summary: 'Either an inclined or a horizontal top branch may be used for the steel’s design stress–strain line. With the horizontal branch the stress is f_yd = f_yk/γ_S and no strain limit needs checking. E_s = 200 GPa.' },
  'EN1992-1-1|4.4.1.1(2)P': { title: 'Nominal cover', summary: 'The nominal cover shown on drawings is the minimum cover plus an allowance for deviation in construction.' },
  'EN1992-1-1|4.4.1.2(2)P': { title: 'Minimum cover', summary: 'The minimum cover is the largest of the cover needed for bond, the cover needed for durability (with any adjustments) and 10 mm.' },
  'EN1992-1-1|4.4.1.2(3)': { title: 'Minimum cover for bond', summary: 'For separated bars the cover for bond equals the bar diameter, plus 5 mm if the maximum aggregate size exceeds 32 mm.' },
  'EN1992-1-1|4.4.1.2(5)': { title: 'Minimum cover for durability', summary: 'The durability cover depends on the exposure class and the structural class. The structural class starts at S4 for a 50-year life and is adjusted for working life, strength class, slab geometry and quality control.' },
  'EN1992-1-1|4.4.1.2(6)': { title: 'Additive safety element Δc_dur,γ', summary: 'The durability cover may be increased by a safety element Δc_dur,γ (a National Annex value; recommended 0 mm).' },
  'EN1992-1-1|4.4.1.2(7)': { title: 'Reduction for stainless steel Δc_dur,st', summary: 'Where stainless steel or other special measures are used, the minimum cover may be reduced by Δc_dur,st (recommended 0 mm without further justification).' },
  'EN1992-1-1|4.4.1.2(8)': { title: 'Reduction for additional protection Δc_dur,add', summary: 'For concrete with additional protection, such as a coating, the minimum cover may be reduced by Δc_dur,add (recommended 0 mm without further justification).' },
  'EN1992-1-1|4.4.1.3(1)P': { title: 'Allowance in design for deviation', summary: 'The nominal cover adds an allowance Δc_dev for deviation in construction to the minimum cover (a National Annex value; recommended 10 mm).' },
  'EN1992-1-1|5.1.3(1)P': { title: 'Load arrangements for continuous members', summary: 'The variable load is placed on the spans in the patterns that give the worst moments and shears. For buildings, the simplified arrangements of alternate spans and of adjacent spans loaded are recommended; a National Annex may set others.' },
  'EN1992-1-1|5.3.1(5)': { title: 'One-way spanning slabs', summary: 'A uniformly loaded slab may be treated as one-way spanning if it has two free, roughly parallel edges, or if it is supported on four edges with the longer span more than twice the shorter.' },
  'EN1992-1-1|5.3.2.2(1)': { title: 'Effective span of beams and slabs', summary: 'The effective span is the clear span plus an allowance at each support that depends on the support type; for an ordinary simple support it is the smaller of half the support width and half the member depth.' },
  'EN1992-1-1|5.4': { title: 'Linear elastic analysis', summary: 'Linear elastic analysis may be used for both ultimate and serviceability limit states, with uncracked section stiffness.' },
  'EN1992-1-1|5.5(4)': { title: 'Linear elastic analysis with limited redistribution', summary: 'Elastic moments in continuous slabs and beams may be redistributed if the ratio δ meets limits that depend on the neutral axis depth x_u/d and the steel ductility class; the limit values k₁ to k₆ are National Annex values.' },
  'EN1992-1-1|6.1(2)P': { title: 'Bending: basic assumptions', summary: 'Plane sections remain plane, bonded steel strains equal the surrounding concrete strains, concrete tensile strength is ignored, and the concrete and steel stresses follow the design stress–strain relationships.' },
  'EN1992-1-1|6.2.1(1)': { title: 'Shear: verification procedure', summary: 'The design shear force V_Ed is compared with the shear resistance of the member without shear reinforcement, V_Rd,c (and, where needed, with that of members with shear reinforcement).' },
  'EN1992-1-1|6.2.1(3)': { title: 'Shear: when no shear reinforcement is needed', summary: 'Where the design shear force does not exceed V_Rd,c, no calculated shear reinforcement is needed.' },
  'EN1992-1-1|6.2.1(8)': { title: 'Shear near supports', summary: 'For members carrying mainly uniformly distributed load, the design shear need not be checked closer than d to the face of the support.' },
  'EN1992-1-1|6.2.2(1)': { title: 'Members not requiring design shear reinforcement', summary: 'Gives the shear resistance V_Rd,c of a member without shear reinforcement from the concrete strength, the effective depth (size factor k) and the tension steel ratio ρ_l, with a lower bound v_min.' },
  'EN1992-1-1|7.3.1(5)': { title: 'Crack width limits', summary: 'A limiting calculated crack width w_max is set by exposure class (a National Annex value), for reinforced concrete under the quasi-permanent load.' },
  'EN1992-1-1|7.3.2(2)': { title: 'Minimum reinforcement for crack control', summary: 'Where cracking must be controlled, a minimum steel area is needed so that the steel does not yield when the concrete first cracks.' },
  'EN1992-1-1|7.3.3(1)': { title: 'Crack control without direct calculation: thin slabs', summary: 'Reinforced slabs in bending, without significant axial tension and not thicker than 200 mm, need no specific crack-control measures when detailed to 9.3.' },
  'EN1992-1-1|7.3.3(2)': { title: 'Crack control without direct calculation', summary: 'Cracks are kept within w_max by limiting either the bar diameter (Table 7.2N, adjusted by Expression 7.6N) or the bar spacing (Table 7.3N), for the steel stress under the quasi-permanent load.' },
  'EN1992-1-1|7.3.4(2)': { title: 'Steel stress in a cracked section', summary: 'σ_s is the stress in the tension steel assuming a cracked section; under long-term load the concrete is represented by its effective modulus.' },
  'EN1992-1-1|7.4.2(2)': { title: 'Limiting span/depth ratios', summary: 'Deflection need not be calculated if the span/effective depth ratio is within the limit from Expressions 7.16a/b (or Table 7.4N), adjusted for the steel stress, long spans with brittle partitions and flanged sections.' },
  'EN1992-1-1|7.4.3(5)': { title: 'Long-term deformation: effective modulus', summary: 'Creep may be allowed for by using an effective modulus of elasticity for the concrete.' },
  'EN1992-1-1|8.2(2)': { title: 'Spacing of bars', summary: 'The clear distance between parallel bars must be at least the largest of k₁ times the bar diameter, the aggregate size plus k₂, and 20 mm.' },
  'EN1992-1-1|8.4.2(2)': { title: 'Ultimate bond stress', summary: 'The design bond stress for ribbed bars depends on the concrete tensile strength, the bond conditions (η₁) and the bar size (η₂).' },
  'EN1992-1-1|8.4.3(2)': { title: 'Basic required anchorage length', summary: 'The length needed to anchor the force A_s σ_sd in a straight bar, assuming the design bond stress acts uniformly.' },
  'EN1992-1-1|8.4.4(1)': { title: 'Design anchorage length', summary: 'The basic anchorage length times the factors α₁ to α₅ (shape, cover, confinement, welded bars, pressure), not less than a minimum length.' },
  'EN1992-1-1|8.7.3(1)': { title: 'Lap length', summary: 'The design lap length is the basic anchorage length times the α factors, including α₆ for the share of bars lapped at one section, not less than a minimum lap length.' },
  'EN1992-1-1|9.2.1.1(1)': { title: 'Minimum longitudinal tension reinforcement', summary: 'The tension steel must not be less than a minimum area that depends on f_ctm/f_yk, with an absolute floor, to avoid brittle failure.' },
  'EN1992-1-1|9.2.1.1(3)': { title: 'Maximum longitudinal reinforcement', summary: 'The tension or compression steel outside lap locations should not exceed A_s,max (recommended 0.04A_c).' },
  'EN1992-1-1|9.2.1.3(2)': { title: 'Curtailment: shift rule', summary: 'The tensile force envelope is shifted along the member by a_l to allow for inclined cracks before bars are curtailed.' },
  'EN1992-1-1|9.3.1.1(1)': { title: 'Solid slabs: minimum and maximum steel', summary: 'The beam rules for minimum and maximum steel (9.2.1.1) apply to slabs in the main direction.' },
  'EN1992-1-1|9.3.1.1(2)': { title: 'Solid slabs: secondary reinforcement', summary: 'One-way slabs need secondary (transverse) reinforcement of at least 20 % of the principal reinforcement.' },
  'EN1992-1-1|9.3.1.1(3)': { title: 'Solid slabs: maximum bar spacing', summary: 'The spacing of bars must not exceed s_max,slabs, which depends on the slab thickness and is tighter near concentrated loads and at the maximum moment (National Annex values).' },
  'EN1992-1-1|9.3.1.1(4)': { title: 'Solid slabs: detailing rules from beams', summary: 'The beam rules for curtailment and anchorage apply to slabs, with the shift a_l taken as d.' },
  'EN1992-1-1|9.3.1.2(1)': { title: 'Reinforcement near supports', summary: 'At least half of the calculated span reinforcement continues to simple supports and is anchored there.' },
  'EN1992-1-1|9.3.1.2(2)': { title: 'Partial fixity at supports', summary: 'Where a support is monolithic but treated as simple in the analysis, top steel for partial fixity is provided over the support, taken into the span from the face of the support.' },
  'EN1992-1-1|9.3.1.3(1)': { title: 'Corner reinforcement', summary: 'Where the corners of a slab are held down against lifting, suitable corner reinforcement should be provided.' },
  'EN1992-1-1|9.3.1.4(1)': { title: 'Reinforcement at free edges', summary: 'A free (unsupported) edge normally needs longitudinal and transverse reinforcement, typically arranged as U-bars.' },
  'EN1992-1-1|9.3.1.4(2)': { title: 'Reinforcement at free edges: existing steel', summary: 'The slab’s normal reinforcement may act as the edge reinforcement.' },
  // beams
  'EN1992-1-1|5.3.2.1(2)': { title: 'Effective flange width: distance between points of zero moment', summary: 'The effective width of a flange depends on l₀, the distance between points of zero moment, which may be estimated from the spans of a continuous beam as in Figure 5.2.' },
  'EN1992-1-1|5.3.2.1(3)': { title: 'Effective width of a T or L beam', summary: 'The flange width that may be taken as working with the web is the web width plus, on each side, a share of the outstand that grows with l₀ but is capped by 0.2 l₀ and by the outstand itself.' },
  'EN1992-1-1|6.2.1(4)': { title: 'Minimum shear reinforcement where none is needed by calculation', summary: 'Where V_Ed does not exceed V_Rd,c no calculated shear steel is required, but beams still receive the minimum shear reinforcement of 9.2.2 (slabs and minor members may omit it).' },
  'EN1992-1-1|6.2.1(5)': { title: 'Members needing shear reinforcement', summary: 'Where V_Ed exceeds V_Rd,c, enough shear reinforcement is provided so that V_Ed does not exceed V_Rd,s (6.2.3).' },
  'EN1992-1-1|6.2.2(6)': { title: 'Upper limit of shear near supports; strength reduction factor ν', summary: 'The shear at the face of a support must not exceed 0.5 b_w d ν f_cd, where ν reduces the concrete strength for cracking in shear.' },
  'EN1992-1-1|6.2.3(1)': { title: 'Truss model for members with shear reinforcement', summary: 'Shear is carried by a truss of concrete struts at angle θ and links as ties; the lever arm z may normally be taken as 0.9d for members without axial force.' },
  'EN1992-1-1|6.2.3(2)': { title: 'Limits of the strut angle', summary: 'The strut inclination θ is chosen within limits on cot θ given by the National Annex (recommended 1 to 2.5). A flatter strut needs fewer links but loads the concrete struts more.' },
  'EN1992-1-1|6.2.3(3)': { title: 'Shear resistance with vertical links', summary: 'The resistance is the smaller of the link (tie) capacity V_Rd,s and the strut capacity V_Rd,max; the effective link area is also limited so that the struts do not crush first.' },
  'EN1992-1-1|9.2.1.2(1)': { title: 'Beams: partial fixity at supports', summary: 'Where a beam is built monolithically with its supports but analysed as simply supported, the support sections are designed for a share β₁ of the maximum span moment.' },
  'EN1992-1-1|9.2.1.2(2)': { title: 'Flanged beams: top steel over intermediate supports', summary: 'Over interior supports of T-beams the tension steel may be spread over the effective flange width, with part of it over the web.' },
  'EN1992-1-1|9.2.1.2(3)': { title: 'Compression bars in beams', summary: 'Longitudinal compression bars included in the resistance must be held by transverse reinforcement at a spacing of no more than 15 times the bar diameter.' },
  'EN1992-1-1|9.2.1.4(1)': { title: 'Bottom steel at end supports', summary: 'At supports with little or no end fixity, at least a share β₂ of the span bottom steel is taken into the support.' },
  'EN1992-1-1|9.2.1.4(2)': { title: 'Anchorage of bottom steel at end supports', summary: 'The bottom bars at an end support are anchored for the force F_Ed from the shifted tension envelope, measured from the line of contact between beam and support.' },
  'EN1992-1-1|9.2.1.5(1)': { title: 'Bottom steel at intermediate supports', summary: 'The bottom steel area taken to intermediate supports follows 9.2.1.4(1), anchored at least 10φ past the face for straight bars.' },
  'EN1992-1-1|9.2.2(5)': { title: 'Minimum shear reinforcement in beams', summary: 'Beams need at least a minimum ratio of shear reinforcement ρ_w,min, set by the National Annex (recommended 0.08√f_ck/f_yk).' },
  'EN1992-1-1|9.2.2(6)': { title: 'Maximum spacing of links along a beam', summary: 'The longitudinal spacing of link sets must not exceed s_l,max, recommended 0.75d(1 + cot α).' },
  'EN1992-1-1|9.2.2(8)': { title: 'Maximum spacing of link legs across a beam', summary: 'The transverse spacing of the legs of a series of links must not exceed s_t,max, recommended 0.75d and not more than 600 mm.' },
  'EN1992-1-1|B.1': { title: 'Annex B: creep coefficient', summary: 'Informative annex giving the creep coefficient from the relative humidity, the notional size of the section, the concrete strength and the age at loading.' },
  // ---------- NA to SLS EN 1992-1-1 ----------
  'NA-SL-EN1992-1-1|2.4.2.4(1)': { title: 'Partial factors for materials (Sri Lanka)', summary: 'Sri Lanka uses the recommended γ_C and γ_S.' },
  'NA-SL-EN1992-1-1|3.1.6(1)P': { title: 'α_cc (Sri Lanka)', summary: 'Sri Lanka sets α_cc = 0.85 for all phenomena.' },
  'NA-SL-EN1992-1-1|3.1.6(2)P': { title: 'α_ct (Sri Lanka)', summary: 'Sri Lanka uses the recommended α_ct = 1.0.' },
  'NA-SL-EN1992-1-1|3.2.2(3)P': { title: 'Upper limit of f_yk (Sri Lanka)', summary: 'Sri Lanka limits the characteristic yield strength of reinforcement to 500 MPa.' },
  'NA-SL-EN1992-1-1|4.4.1.2(6)': { title: 'Δc_dur,γ (Sri Lanka)', summary: 'Sri Lanka uses the recommended value, 0 mm.' },
  'NA-SL-EN1992-1-1|4.4.1.2(7)': { title: 'Δc_dur,st (Sri Lanka)', summary: 'Sri Lanka uses the recommended value, 0 mm.' },
  'NA-SL-EN1992-1-1|4.4.1.2(8)': { title: 'Δc_dur,add (Sri Lanka)', summary: 'Sri Lanka uses the recommended value, 0 mm.' },
  'NA-SL-EN1992-1-1|4.4.1.3(1)P': { title: 'Δc_dev (Sri Lanka)', summary: 'Sri Lanka uses the recommended allowance for deviation, 10 mm.' },
  'NA-SL-EN1992-1-1|5.1.3(1)P': { title: 'Load arrangements (Sri Lanka)', summary: 'Sri Lanka allows (a) alternate and adjacent spans loaded, (b) all spans then alternate spans loaded, or (c) all spans loaded with support moments reduced by 20 % where the bay area exceeds 30 m², Q_k/G_k ≤ 1.25 and Q_k ≤ 5 kN/m².' },
  'NA-SL-EN1992-1-1|5.5(4)': { title: 'Redistribution limits (Sri Lanka)', summary: 'For f_yk ≤ 500 MPa Sri Lanka uses k₁ = k₃ = 0.4 and k₂ = k₄ = 0.6 + 0.0014/ε_cu2, with k₅ = 0.7 and k₆ = 0.8.' },
  'NA-SL-EN1992-1-1|6.2.2(1)': { title: 'Shear resistance values (Sri Lanka)', summary: 'Sri Lanka uses the recommended C_Rd,c = 0.18/γ_C, v_min and k₁ = 0.15.' },
  'NA-SL-EN1992-1-1|7.3.1(5)': { title: 'Crack width limits (Sri Lanka, Table NA.2)', summary: 'Sri Lanka limits crack widths in reinforced concrete to 0.3 mm in every exposure class, including X0 and XC1.' },
  'NA-SL-EN1992-1-1|7.4.2(2)': { title: 'Span/depth ratios (Sri Lanka, Table NA.3)', summary: 'Sri Lanka gives K and the basic span/depth ratios in Table NA.3 (the same values as Table 7.4N), and limits A_s,prov/A_s,req to 1.5 when adjusting the ratio (note 5).' },
  'NA-SL-EN1992-1-1|8.2(2)': { title: 'Bar spacing values (Sri Lanka)', summary: 'Sri Lanka uses the recommended k₁ = 1 and k₂ = 5 mm.' },
  'NA-SL-EN1992-1-1|6.2.2(6)': { title: 'ν (Sri Lanka)', summary: 'Sri Lanka uses the recommended ν = 0.6(1 − f_ck/250).' },
  'NA-SL-EN1992-1-1|6.2.3(2)': { title: 'Limits of cot θ (Sri Lanka)', summary: 'Sri Lanka keeps 1 ≤ cot θ ≤ 2.5, except that cot θ = 1.0 is used where shear acts together with externally applied tension (not covered by this tool).' },
  'NA-SL-EN1992-1-1|9.2.1.3(1)': { title: 'β₁, support moment in monolithic construction (Sri Lanka)', summary: 'Sri Lanka sets β₁ = 0.3 of the maximum span moment (the NA table lists it under 9.2.1.3(1)).' },
  'NA-SL-EN1992-1-1|9.2.1.4(1)': { title: 'β₂, bottom steel at end supports (Sri Lanka)', summary: 'Sri Lanka sets 0.3 of the span bottom steel (printed as β₁ in the NA table; the parameter of this clause is β₂).' },
  'NA-SL-EN1992-1-1|9.2.2(5)': { title: 'Minimum shear reinforcement (Sri Lanka)', summary: 'Sri Lanka uses the recommended ρ_w,min = 0.08√f_ck/f_yk.' },
  'NA-SL-EN1992-1-1|9.2.2(6)': { title: 'Maximum link spacing along the beam (Sri Lanka)', summary: 'Sri Lanka uses the recommended s_l,max = 0.75d(1 + cot α).' },
  'NA-SL-EN1992-1-1|9.2.2(8)': { title: 'Spacing of link legs across the beam (Sri Lanka)', summary: 'Along the span the links are no more than 0.75d apart. Across the beam, no tension bar may be more than 150 mm from a vertical leg, legs are no more than 400 mm apart, and never more than d.' },
  'NA-SL-EN1992-1-1|9.3.1.1(3)': { title: 'Maximum bar spacing in slabs (Sri Lanka)', summary: 'Principal bars: 3h, not more than 300 mm; secondary bars: 3.5h, not more than 300 mm. Near concentrated loads or at the maximum moment: 2h ≤ 250 mm and 3h ≤ 350 mm.' },
  // ---------- BS 8110-1 ----------
  'BS8110-1|3.5.3.2': { title: 'Two-way slabs: symbols', summary: 'Defines l_x (shorter side), l_y (longer side), n = 1.4G_k + 1.6Q_k and the moment coefficients used in 3.5.3.' },
  'BS8110-1|3.5.3.4': { title: 'Restrained slabs (corners held down)', summary: 'For panels whose corners are held down and have torsion steel, the design moments are β n l_x² with the coefficients of Table 3.14. Used here only to cross-check the plate analysis.' },
  'BS8110-1|3.5.3.5': { title: 'Conditions for using Table 3.14', summary: 'The coefficients apply to the middle three-quarters of each strip; adjacent panels should be similarly loaded and spanned, and corners need torsion reinforcement.' },
};

/** Item-level notes (tables, figures, expressions), keyed `doc|Table x`, `doc|Figure x` or `doc|Eq x`. */
const ITEMS: Record<Key, ClauseNote> = {
  'EN1990|Table A1.1': { title: 'Table A1.1 — ψ factors for buildings', summary: 'Category A (domestic): ψ₀ = 0.7, ψ₁ = 0.5, ψ₂ = 0.3. Category B (offices): 0.7, 0.5, 0.3. Categories C and D: 0.7, 0.7, 0.6. Category H (roofs): 0, 0, 0. Wind: 0.6, 0.2, 0.' },
  'EN1990|Table A1.2(B)': { title: 'Table A1.2(B) — design values of actions (STR, set B)', summary: 'Recommended values: γ_G,sup = 1.35, γ_G,inf = 1.00, γ_Q = 1.5 (0 where favourable), ξ = 0.85.' },
  'EN1990|Eq 6.10': { title: 'Expression 6.10', summary: 'Permanent actions, the leading variable action in full and the accompanying ones times ψ₀.', tex: '\\sum \\gamma_{G,j} G_{k,j} + \\gamma_{Q,1} Q_{k,1} + \\sum_{i>1} \\gamma_{Q,i}\\psi_{0,i} Q_{k,i}' },
  'EN1990|Eq 6.10a': { title: 'Expression 6.10a', summary: 'Permanent actions with every variable action reduced by ψ₀.', tex: '\\sum \\gamma_{G,j} G_{k,j} + \\gamma_{Q,1}\\psi_{0,1} Q_{k,1} + \\sum_{i>1} \\gamma_{Q,i}\\psi_{0,i} Q_{k,i}' },
  'EN1990|Eq 6.10b': { title: 'Expression 6.10b', summary: 'Permanent actions reduced by ξ, the leading variable action in full and the others times ψ₀.', tex: '\\sum \\xi_j\\gamma_{G,j} G_{k,j} + \\gamma_{Q,1} Q_{k,1} + \\sum_{i>1} \\gamma_{Q,i}\\psi_{0,i} Q_{k,i}' },
  'EN1990|Eq 6.14b': { title: 'Expression 6.14b — characteristic combination', summary: 'Permanent actions, the leading variable action in full, the others times ψ₀.', tex: '\\sum G_{k,j} + Q_{k,1} + \\sum_{i>1} \\psi_{0,i} Q_{k,i}' },
  'EN1990|Eq 6.15b': { title: 'Expression 6.15b — frequent combination', summary: 'Permanent actions, the leading variable action times ψ₁, the others times ψ₂.', tex: '\\sum G_{k,j} + \\psi_{1,1} Q_{k,1} + \\sum_{i>1} \\psi_{2,i} Q_{k,i}' },
  'EN1990|Eq 6.16b': { title: 'Expression 6.16b — quasi-permanent combination', summary: 'Permanent actions and every variable action times ψ₂.', tex: '\\sum G_{k,j} + \\sum_{i \\ge 1} \\psi_{2,i} Q_{k,i}' },
  'EN1991-1-1|Table A.1': { title: 'Table A.1 — densities of concrete', summary: 'Normal-weight concrete 24 kN/m³, plus 1 kN/m³ for normal reinforcement: 25 kN/m³ for reinforced concrete.' },
  'EN1991-1-1|Table 6.2': { title: 'Table 6.2 — imposed loads on floors, balconies and stairs', summary: 'Recommended q_k: A floors 2.0, stairs 2.0, balconies 2.5; B 3.0; C1 3.0, C2 4.0, C3 5.0, C4 5.0, C5 5.0; D1 4.0, D2 5.0 kN/m².' },
  'EN1991-1-1|Table 6.10': { title: 'Table 6.10 — imposed loads on roofs of category H', summary: 'Recommended q_k = 0.4 kN/m² and Q_k = 1.0 kN.' },
  'EN1992-1-1|Table 2.1N': { title: 'Table 2.1N — partial factors for materials', summary: 'Persistent and transient design situations: γ_C = 1.5, γ_S = 1.15.' },
  'EN1992-1-1|Table 3.1': { title: 'Table 3.1 — strength and deformation of concrete', summary: 'For each strength class: f_ck, f_ck,cube and the relations used by the tool (valid up to C50/60); ε_cu2 = 3.5 ‰.', tex: ['f_{cm} = f_{ck} + 8', 'f_{ctm} = 0.30\\,f_{ck}^{2/3}', 'f_{ctk,0.05} = 0.7\\,f_{ctm}', 'E_{cm} = 22\\,(f_{cm}/10)^{0.3}\\ \\text{GPa}'] },
  'EN1992-1-1|Eq 3.15': { title: 'Expression 3.15', summary: 'Design compressive strength.', tex: 'f_{cd} = \\alpha_{cc}\\,f_{ck}/\\gamma_C' },
  'EN1992-1-1|Eq 3.16': { title: 'Expression 3.16', summary: 'Design tensile strength.', tex: 'f_{ctd} = \\alpha_{ct}\\,f_{ctk,0.05}/\\gamma_C' },
  'EN1992-1-1|Eq 3.19': { title: 'Expression 3.19', summary: 'Factor for the depth of the stress block, for f_ck ≤ 50 MPa.', tex: '\\lambda = 0.8' },
  'EN1992-1-1|Eq 3.21': { title: 'Expression 3.21', summary: 'Factor for the stress in the stress block, for f_ck ≤ 50 MPa.', tex: '\\eta = 1.0' },
  'EN1992-1-1|Figure 3.5': { title: 'Figure 3.5 — rectangular stress distribution', summary: 'Shows the stress block of depth λx and stress ηf_cd replacing the parabolic distribution.' },
  'EN1992-1-1|Figure 3.8': { title: 'Figure 3.8 — design stress–strain diagram for reinforcement', summary: 'Shows the idealised and design lines, with (A) an inclined and (B) a horizontal top branch at f_yd.' },
  'EN1992-1-1|Eq 4.1': { title: 'Expression 4.1', summary: 'Nominal cover.', tex: 'c_{nom} = c_{min} + \\Delta c_{dev}' },
  'EN1992-1-1|Eq 4.2': { title: 'Expression 4.2', summary: 'Minimum cover.', tex: 'c_{min} = \\max\\{c_{min,b};\\ c_{min,dur} + \\Delta c_{dur,\\gamma} - \\Delta c_{dur,st} - \\Delta c_{dur,add};\\ 10\\ \\mathrm{mm}\\}' },
  'EN1992-1-1|Table 4.2': { title: 'Table 4.2 — minimum cover for bond', summary: 'Separated bars: c_min,b = bar diameter; add 5 mm when the nominal maximum aggregate size exceeds 32 mm.' },
  'EN1992-1-1|Table 4.3N': { title: 'Table 4.3N — recommended structural classification', summary: 'Start at S4 for a 50-year working life; +2 for 100 years; −1 for a strength class at or above a threshold that depends on exposure; −1 for slab geometry; −1 for special quality control; minimum S1.' },
  'EN1992-1-1|Table 4.4N': { title: 'Table 4.4N — minimum cover for durability', summary: 'c_min,dur for reinforcing steel by structural class (S1–S6) and exposure class (X0, XC1, XC2/XC3, XC4, XD1/XS1, XD2/XS2, XD3/XS3).' },
  'EN1992-1-1|Eq 5.8': { title: 'Expression 5.8', summary: 'Effective span.', tex: 'l_{eff} = l_n + a_1 + a_2' },
  'EN1992-1-1|Figure 5.4': { title: 'Figure 5.4 — effective span for different supports', summary: 'Shows a_i for non-continuous, continuous, fully restrained, bearing and cantilever supports; for a simple support a_i = min(h/2, t/2).' },
  'EN1992-1-1|Eq 5.10a': { title: 'Expression 5.10a', summary: 'Redistribution limit for f_ck ≤ 50 MPa (and δ ≥ k₅ for Class B and C steel).', tex: '\\delta \\ge k_1 + k_2\\,x_u/d' },
  'EN1992-1-1|Eq 6.2.a': { title: 'Expression 6.2.a', summary: 'Shear resistance of a member without shear reinforcement.', tex: ['V_{Rd,c} = \\left[C_{Rd,c}\\,k\\,(100\\,\\rho_l f_{ck})^{1/3} + k_1\\sigma_{cp}\\right] b_w d', 'k = 1 + \\sqrt{200/d} \\le 2.0', '\\rho_l = \\dfrac{A_{sl}}{b_w d} \\le 0.02'] },
  'EN1992-1-1|Eq 6.2.b': { title: 'Expression 6.2.b', summary: 'Lower bound of the shear resistance.', tex: 'V_{Rd,c} \\ge (v_{min} + k_1\\sigma_{cp})\\,b_w d' },
  'EN1992-1-1|Eq 6.3N': { title: 'Expression 6.3N', summary: 'Recommended minimum shear strength.', tex: 'v_{min} = 0.035\\,k^{3/2} f_{ck}^{1/2}' },
  'EN1992-1-1|Table 7.1N': { title: 'Table 7.1N — recommended w_max', summary: 'Reinforced concrete under the quasi-permanent load: X0 and XC1 0.4 mm (appearance); XC2–XC4, XD and XS classes 0.3 mm.' },
  'EN1992-1-1|Eq 7.1': { title: 'Expression 7.1', summary: 'Minimum reinforcement for crack control (k_c = 0.4 for bending, k from the depth, A_ct the tension zone).', tex: 'A_{s,min}\\,\\sigma_s = k_c\\,k\\,f_{ct,eff}\\,A_{ct}' },
  'EN1992-1-1|Table 7.2N': { title: 'Table 7.2N — maximum bar diameters', summary: 'Maximum bar size φ*_s for the steel stress and crack width limit (0.4, 0.3, 0.2 mm), for the reference case of Expression 7.6N.' },
  'EN1992-1-1|Table 7.3N': { title: 'Table 7.3N — maximum bar spacing', summary: 'Maximum bar spacing for the steel stress and crack width limit (0.4, 0.3, 0.2 mm), for cracking mainly from loads.' },
  'EN1992-1-1|Eq 7.6N': { title: 'Expression 7.6N', summary: 'Adjustment of the Table 7.2N bar size for bending.', tex: '\\phi_s = \\phi^{*}_s\\,\\dfrac{f_{ct,eff}}{2.9}\\,\\dfrac{k_c\\,h_{cr}}{2(h - d)}' },
  'EN1992-1-1|Table 7.4N': { title: 'Table 7.4N — basic span/depth ratios', summary: 'K and l/d at ρ = 1.5 % and 0.5 %: simply supported 1.0 (14, 20); end span 1.3 (18, 26); interior span 1.5 (20, 30); flat slab 1.2 (17, 24); cantilever 0.4 (6, 8). Two-way slabs use the shorter span.' },
  'EN1992-1-1|Eq 7.16.a': { title: 'Expression 7.16a (ρ ≤ ρ₀)', summary: 'Limiting span/depth ratio for lightly reinforced members; ρ₀ = 10⁻³√f_ck.', tex: '\\dfrac{l}{d} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho} + 3.2\\sqrt{f_{ck}}\\left(\\dfrac{\\rho_0}{\\rho} - 1\\right)^{3/2}\\right]' },
  'EN1992-1-1|Eq 7.16.b': { title: 'Expression 7.16b (ρ > ρ₀)', summary: 'Limiting span/depth ratio for more heavily reinforced members.', tex: "\\dfrac{l}{d} = K\\left[11 + 1.5\\sqrt{f_{ck}}\\dfrac{\\rho_0}{\\rho - \\rho'} + \\dfrac{1}{12}\\sqrt{f_{ck}}\\sqrt{\\dfrac{\\rho'}{\\rho_0}}\\right]" },
  'EN1992-1-1|Eq 7.17': { title: 'Expression 7.17', summary: 'Adjustment of the span/depth limit for the steel stress under service load.', tex: '\\dfrac{310}{\\sigma_s} = \\dfrac{500}{f_{yk}\\,A_{s,req}/A_{s,prov}}' },
  'EN1992-1-1|Eq 7.20': { title: 'Expression 7.20', summary: 'Effective modulus allowing for creep.', tex: 'E_{c,eff} = \\dfrac{E_{cm}}{1 + \\varphi(\\infty, t_0)}' },
  'EN1992-1-1|Eq 8.2': { title: 'Expression 8.2', summary: 'Design value of the ultimate bond stress.', tex: 'f_{bd} = 2.25\\,\\eta_1\\eta_2\\,f_{ctd}' },
  'EN1992-1-1|Eq 8.3': { title: 'Expression 8.3', summary: 'Basic required anchorage length.', tex: 'l_{b,rqd} = \\dfrac{\\phi}{4}\\,\\dfrac{\\sigma_{sd}}{f_{bd}}' },
  'EN1992-1-1|Eq 8.4': { title: 'Expression 8.4', summary: 'Design anchorage length.', tex: 'l_{bd} = \\alpha_1\\alpha_2\\alpha_3\\alpha_4\\alpha_5\\,l_{b,rqd} \\ge l_{b,min}' },
  'EN1992-1-1|Eq 8.6': { title: 'Expression 8.6', summary: 'Minimum anchorage length for bars in tension.', tex: 'l_{b,min} = \\max\\{0.3\\,l_{b,rqd};\\ 10\\phi;\\ 100\\ \\mathrm{mm}\\}' },
  'EN1992-1-1|Eq 8.10': { title: 'Expression 8.10', summary: 'Design lap length.', tex: 'l_0 = \\alpha_1\\alpha_2\\alpha_3\\alpha_5\\alpha_6\\,l_{b,rqd} \\ge l_{0,min}' },
  'EN1992-1-1|Eq 8.11': { title: 'Expression 8.11', summary: 'Minimum lap length.', tex: 'l_{0,min} = \\max\\{0.3\\,\\alpha_6\\,l_{b,rqd};\\ 15\\phi;\\ 200\\ \\mathrm{mm}\\}' },
  'EN1992-1-1|Eq 9.1N': { title: 'Expression 9.1N', summary: 'Minimum tension reinforcement.', tex: 'A_{s,min} = 0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b_t d \\ge 0.0013\\,b_t d' },
  'EN1992-1-1|Eq 5.7': { title: 'Expressions 5.7, 5.7a and 5.7b', summary: 'Effective flange width of a T or L beam.', tex: ['b_{eff} = \\sum b_{eff,i} + b_w \\le b', 'b_{eff,i} = 0.2\\,b_i + 0.1\\,l_0 \\le 0.2\\,l_0', 'b_{eff,i} \\le b_i'] },
  'EN1992-1-1|Figure 5.2': { title: 'Figure 5.2 — l₀ for the effective flange width', summary: 'End span 0.85 l₁, interior span 0.7 l₂, over an interior support 0.15(l₁ + l₂), over the support of a cantilever 0.15 l₂ + l₃.' },
  'EN1992-1-1|Figure 5.3': { title: 'Figure 5.3 — effective flange width parameters', summary: 'Shows b_w, the outstands b₁ and b₂ (half the clear distance to the next web), b_eff,1, b_eff,2 and the total width b.' },
  'EN1992-1-1|Eq 6.5': { title: 'Expression 6.5', summary: 'Upper limit of the shear at the face of a support.', tex: 'V_{Ed} \\le 0.5\\,b_w d\\,\\nu f_{cd}' },
  'EN1992-1-1|Eq 6.6N': { title: 'Expression 6.6N', summary: 'Strength reduction factor for concrete cracked in shear (f_ck in MPa).', tex: '\\nu = 0.6\\left[1 - \\dfrac{f_{ck}}{250}\\right]' },
  'EN1992-1-1|Eq 6.7N': { title: 'Expression 6.7N', summary: 'Recommended limits of the strut angle.', tex: '1 \\le \\cot\\theta \\le 2.5' },
  'EN1992-1-1|Eq 6.8': { title: 'Expression 6.8', summary: 'Shear resistance of vertical links.', tex: 'V_{Rd,s} = \\dfrac{A_{sw}}{s}\\,z\\,f_{ywd}\\cot\\theta' },
  'EN1992-1-1|Eq 6.9': { title: 'Expression 6.9', summary: 'Strut resistance with vertical links (α_cw = 1 without prestress; ν₁ = ν).', tex: 'V_{Rd,max} = \\dfrac{\\alpha_{cw} b_w z\\,\\nu_1 f_{cd}}{\\cot\\theta + \\tan\\theta}' },
  'EN1992-1-1|Eq 6.12': { title: 'Expression 6.12', summary: 'Maximum effective link area with cot θ = 1 (vertical links).', tex: '\\dfrac{A_{sw,max} f_{ywd}}{b_w s} \\le \\tfrac{1}{2}\\alpha_{cw}\\nu_1 f_{cd}' },
  'EN1992-1-1|Eq 7.2': { title: 'Expression 7.2', summary: 'k_c for rectangular sections and webs; with no axial force it is 0.4.', tex: 'k_c = 0.4\\left[1 - \\dfrac{\\sigma_c}{k_1 (h/h^*) f_{ct,eff}}\\right] \\le 1' },
  'EN1992-1-1|Eq 7.3': { title: 'Expression 7.3', summary: 'k_c for a flange in tension, from the tensile force in the flange just before cracking.', tex: 'k_c = 0.9\\,\\dfrac{F_{cr}}{A_{ct} f_{ct,eff}} \\ge 0.5' },
  'EN1992-1-1|Eq 9.2': { title: 'Expression 9.2', summary: 'Shift of the moment curve for members with shear reinforcement (vertical links: cot α = 0).', tex: 'a_l = z\\,(\\cot\\theta - \\cot\\alpha)/2' },
  'EN1992-1-1|Eq 9.3': { title: 'Expression 9.3', summary: 'Force to be anchored at an end support (no axial force here).', tex: 'F_{Ed} = |V_{Ed}|\\,a_l/z + N_{Ed}' },
  'EN1992-1-1|Eq 9.4': { title: 'Expression 9.4', summary: 'Shear reinforcement ratio (vertical links: sin α = 1).', tex: '\\rho_w = \\dfrac{A_{sw}}{s\\,b_w \\sin\\alpha}' },
  'EN1992-1-1|Eq 9.5N': { title: 'Expression 9.5N', summary: 'Recommended minimum shear reinforcement ratio.', tex: '\\rho_{w,min} = \\dfrac{0.08\\sqrt{f_{ck}}}{f_{yk}}' },
  'EN1992-1-1|Eq 9.6N': { title: 'Expression 9.6N', summary: 'Recommended maximum spacing of links along the beam.', tex: 's_{l,max} = 0.75\\,d\\,(1 + \\cot\\alpha)' },
  'EN1992-1-1|Eq 9.8N': { title: 'Expression 9.8N', summary: 'Recommended maximum spacing of link legs across the beam.', tex: 's_{t,max} = 0.75\\,d \\le 600\\ \\mathrm{mm}' },
  'EN1992-1-1|Figure 9.8': { title: 'Figure 9.8 — edge reinforcement for slabs', summary: 'Shows U-bars along a free edge, lapping with the top and bottom reinforcement.' },
  'EN1992-1-1|Eq B.1': { title: 'Expression B.1', summary: 'Creep coefficient.', tex: '\\varphi(t, t_0) = \\varphi_0\\,\\beta_c(t, t_0)' },
  'EN1992-1-1|Eq B.2': { title: 'Expression B.2', summary: 'Notional creep coefficient.', tex: '\\varphi_0 = \\varphi_{RH}\\,\\beta(f_{cm})\\,\\beta(t_0)' },
  'EN1992-1-1|Eq B.3b': { title: 'Expression B.3b (f_cm > 35 MPa)', summary: 'Effect of relative humidity; α₁ = (35/f_cm)^0.7, α₂ = (35/f_cm)^0.2. For f_cm ≤ 35 MPa, B.3a applies without the α factors.', tex: '\\varphi_{RH} = \\left[1 + \\dfrac{1 - RH/100}{0.1\\sqrt[3]{h_0}}\\,\\alpha_1\\right]\\alpha_2' },
  'EN1992-1-1|Eq B.4': { title: 'Expression B.4', summary: 'Effect of concrete strength.', tex: '\\beta(f_{cm}) = \\dfrac{16.8}{\\sqrt{f_{cm}}}' },
  'EN1992-1-1|Eq B.5': { title: 'Expression B.5', summary: 'Effect of the age at loading.', tex: '\\beta(t_0) = \\dfrac{1}{0.1 + t_0^{0.20}}' },
  'NA-SL-EN1992-1-1|Table NA.1': { title: 'Table NA.1 — Sri Lanka decisions on NDPs', summary: 'One row per Nationally Determined Parameter: the Eurocode recommendation and the Sri Lanka decision.' },
  'NA-SL-EN1992-1-1|Table NA.2': { title: 'Table NA.2 — w_max (Sri Lanka)', summary: 'Reinforced concrete: 0.3 mm for every exposure class under the quasi-permanent load.' },
  'NA-SL-EN1992-1-1|Table NA.3': { title: 'Table NA.3 — basic span/depth ratios (Sri Lanka)', summary: 'Same K and l/d values as Table 7.4N; note 5 limits A_s,prov/A_s,req to 1.5 when the ratio is adjusted.' },
  'BS8110-1|Table 3.14': { title: 'Table 3.14 — moment coefficients for restrained panels', summary: 'β_sx for the short span (at mid-span and over continuous edges) by l_y/l_x and panel type, and β_sy for the long span.' },
  'BS8110-1|Eq 14': { title: 'Equation 14', summary: 'Short-span design moment per unit width.', tex: 'm_{sx} = \\beta_{sx}\\,n\\,l_x^2' },
  'BS8110-1|Eq 15': { title: 'Equation 15', summary: 'Long-span design moment per unit width.', tex: 'm_{sy} = \\beta_{sy}\\,n\\,l_x^2' },
};

const edition = (doc: DocId) => DOCS[doc].full.split(' (')[0];

/** The equations of a note, one per line. */
export const equationsOf = (n?: ClauseNote): string[] => (n?.tex === undefined ? [] : Array.isArray(n.tex) ? n.tex : [n.tex]);

/** The edition, where in it, and the clause and table/figure/expression notes for one reference. */
export function clauseNote(r: Ref): { heading: string; doc: string; where: string; clause?: ClauseNote; item?: ClauseNote } {
  const where = [`Clause ${r.clause}`];
  if (r.table) where.push(`Table ${r.table}`);
  if (r.figure) where.push(`Figure ${r.figure}`);
  if (r.expression) where.push(`Expression (${r.expression})`);
  const itemKey = r.table ? `Table ${r.table}` : r.figure ? `Figure ${r.figure}` : r.expression ? `Eq ${r.expression}` : null;
  const doc = edition(r.doc);
  return {
    heading: `${doc}, ${[`clause ${r.clause}`, ...where.slice(1)].join(', ')}`,
    doc,
    where: where.join(', '),
    clause: CLAUSES[`${r.doc}|${r.clause}`],
    item: itemKey ? ITEMS[`${r.doc}|${itemKey}`] : undefined,
  };
}
