export interface ClauseDetail {
  id: string;
  title: string;
  reference: string;
  description: string;
  formulas?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export const CLAUSE_REGISTRY: Record<string, ClauseDetail> = {
  'cl-3-2': {
    id: 'cl-3-2',
    title: 'Material Properties (Steel Grades)',
    reference: 'EN 1993-1-1:2005 Cl 3.2',
    description: 'Structural steel grades are specified by their nominal yield strength (fy) and ultimate tensile strength (fu). Nominal values of fy and fu for hot rolled structural steel should be taken from Table 3.1 based on element thickness.',
    table: {
      headers: ['Steel Grade', 'Nominal Thickness t ≤ 40 mm (fy, MPa)', 'Nominal Thickness t ≤ 40 mm (fu, MPa)'],
      rows: [
        ['S235', '235', '360'],
        ['S275', '275', '430'],
        ['S355', '355', '490'],
        ['S420', '420', '520'],
        ['S460', '460', '540']
      ]
    }
  },
  'cl-6-2-2-2': {
    id: 'cl-6-2-2-2',
    title: 'Net Cross-Sectional Area',
    reference: 'EN 1993-1-1:2005 Cl 6.2.2.2',
    description: 'The net area of a cross-section is the gross cross-sectional area minus deductions for all fastener holes and other openings. Staggered holes are calculated by adding (s^2 * t) / (4 * g) for each stagger diagonal.',
    formulas: [
      'A_{net} = A_g - \\sum d_0 \\cdot t'
    ]
  },
  'cl-6-2-3': {
    id: 'cl-6-2-3',
    title: 'Tension Resistance Check',
    reference: 'EN 1993-1-1:2005 Cl 6.2.3',
    description: 'Tension members must satisfy the requirement that the design axial tension force (N_Ed) does not exceed the design tension resistance (N_t,Rd). For members with connections, the design resistance is the lesser of the plastic resistance of the gross cross-section (N_pl,Rd) and the ultimate resistance of the net cross-section at bolt holes (N_u,Rd).',
    formulas: [
      'N_{t,Rd} = \\min(N_{pl,Rd},\\; N_{u,Rd})',
      'N_{pl,Rd} = \\frac{A_g \\cdot f_y}{\\gamma_{M0}} \\quad \\text{(Plastic yielding of gross section)}',
      'N_{u,Rd} = \\frac{0.9 \\cdot A_{net} \\cdot f_u}{\\gamma_{M2}} \\quad \\text{(Ultimate failure at net section)}'
    ]
  },
  'ec3-1-8-t3-1': {
    id: 'ec3-1-8-t3-1',
    title: 'Nominal Bolt Hole Clearances',
    reference: 'EN 1993-1-8:2005 Table 3.1',
    description: 'Hole clearance is the difference between bolt shank diameter (d) and hole diameter (d0). Standard clearances are used to avoid excessive slip in shear connections while maintaining ease of installation.',
    table: {
      headers: ['Nominal Bolt Size d (mm)', 'Standard Hole Clearance (mm)', 'Resulting Hole Diameter d0 (mm)'],
      rows: [
        ['d ≤ 14', '1.0', 'd + 1'],
        ['16 ≤ d ≤ 24', '2.0', 'd + 2'],
        ['d ≥ 27', '3.0', 'd + 3']
      ]
    }
  },
  'cl-6-2-4': {
    id: 'cl-6-2-4',
    title: 'Cross-Sectional Compression Resistance',
    reference: 'EN 1993-1-1:2005 Cl 6.2.4',
    description: 'For members in compression, the design value of the compressive force (N_Ed) must not exceed the design resistance of the cross-section (N_c,Rd) for uniform compression. The resistance is based on the gross area (A) for Class 1, 2, or 3 sections, or effective area (A_eff) for Class 4 sections.',
    formulas: [
      'N_{c,Rd} = \\frac{A \\cdot f_y}{\\gamma_{M0}} \\quad \\text{(Class 1, 2, or 3 cross-sections)}',
      'N_{c,Rd} = \\frac{A_{eff} \\cdot f_y}{\\gamma_{M0}} \\quad \\text{(Class 4 cross-sections)}'
    ]
  },
  'cl-6-3-1': {
    id: 'cl-6-3-1',
    title: 'Uniform Member Buckling in Compression',
    reference: 'EN 1993-1-1:2005 Cl 6.3.1',
    description: 'A member in compression must be verified against buckling. The design compressive force (N_Ed) must satisfy N_Ed / N_b,Rd ≤ 1.0, where N_b,Rd is the design buckling resistance of the member.',
    formulas: [
      'N_{b,Rd} = \\frac{\\chi \\cdot A \\cdot f_y}{\\gamma_{M1}} \\quad \\text{(Class 1, 2, 3 members)}',
      '\\chi = \\frac{1}{\\Phi + \\sqrt{\\Phi^2 - \\bar{\\lambda}^2}} \\leq 1.0 \\quad \\text{(Reduction factor)}',
      '\\Phi = 0.5\\left[1 + \\alpha(\\bar{\\lambda} - 0.2) + \\bar{\\lambda}^2\\right]',
      '\\bar{\\lambda} = \\sqrt{\\frac{A \\cdot f_y}{N_{cr}}} = \\frac{L_{cr}}{i} \\frac{1}{\\lambda_1} \\quad \\text{(Non-dimensional slenderness)}'
    ]
  },
  'cl-6-3-1-3': {
    id: 'cl-6-3-1-3',
    title: 'Reference Slenderness λ₁',
    reference: 'EN 1993-1-1:2005 Cl 6.3.1.3',
    description: 'The reference slenderness parameter λ1 is used to normalize the member slenderness. It is based on Euler buckling criteria and corresponds to the slenderness at which elastic buckling stress equals the yield strength.',
    formulas: [
      '\\lambda_1 = \\pi \\sqrt{\\frac{E}{f_y}} = 93.9 \\cdot \\varepsilon',
      '\\varepsilon = \\sqrt{\\frac{235}{f_y}} \\quad \\text{(Material yield factor)}'
    ]
  },
  'cl-6-3-1-2': {
    id: 'cl-6-3-1-2',
    title: 'Buckling Curves & Imperfection Factors',
    reference: 'EN 1993-1-1:2005 Table 6.1 & 6.2',
    description: 'Structural members have initial geometric imperfections and residual stresses. These are accounted for by choosing a buckling curve (a0, a, b, c, d) depending on the section type, dimensions, and axis of buckling, which determines the imperfection factor α.',
    table: {
      headers: ['Buckling Curve', 'Imperfection Factor α', 'Typical Cross-Section Applications'],
      rows: [
        ['a0', '0.13', 'Hot-rolled I-sections (h/b > 1.2, t_f ≤ 40mm) buckling about y-y (S460)'],
        ['a', '0.21', 'Hot-rolled I-sections (h/b > 1.2, t_f ≤ 40mm) buckling about y-y (S235-S420)'],
        ['b', '0.34', 'Hot-rolled I-sections buckling about z-z, or welded box sections'],
        ['c', '0.49', 'Welded I-sections buckling about z-z, or thick rolled plates'],
        ['d', '0.76', 'Welded I-sections with very thick flanges (t_f > 40mm)']
      ]
    }
  },
  'cl-5-5': {
    id: 'cl-5-5',
    title: 'Cross-Section Classification',
    reference: 'EN 1993-1-1:2005 Cl 5.5 & Table 5.2',
    description: 'Cross-sections are classified into four classes to determine the extent to which their resistance is limited by local buckling. Class 1 can form plastic hinges with rotation capacity. Class 2 can develop plastic moment but has limited rotation. Class 3 develops elastic yield but buckles before plastic hinge forms. Class 4 buckles before elastic yield.',
    table: {
      headers: ['Compression Part', 'Class 1 Limit (c/t)', 'Class 2 Limit (c/t)', 'Class 3 Limit (c/t)'],
      rows: [
        ['Flange (Outstand in compression)', '≤ 9 ε', '≤ 10 ε', '≤ 14 ε'],
        ['Web (Internal part in pure bending)', '≤ 72 ε', '≤ 83 ε', '≤ 124 ε'],
        ['Web (Internal part in pure compression)', '≤ 33 ε', '≤ 38 ε', '≤ 42 ε']
      ]
    }
  },
  'cl-6-2-6': {
    id: 'cl-6-2-6',
    title: 'Shear Resistance',
    reference: 'EN 1993-1-1:2005 Cl 6.2.6',
    description: 'The design value of the shear force (V_Ed) must not exceed the design shear resistance (V_c,Rd). For plastic design, the resistance is the plastic shear resistance (V_pl,Rd) which is determined based on the shear area (Av) of the cross-section.',
    formulas: [
      'V_{c,Rd} = V_{pl,Rd} = \\frac{A_v \\cdot (f_y / \\sqrt{3})}{\\gamma_{M0}}'
    ]
  },
  'cl-6-2-5': {
    id: 'cl-6-2-5',
    title: 'Cross-Section Bending Resistance',
    reference: 'EN 1993-1-1:2005 Cl 6.2.5',
    description: 'The design bending moment (M_Ed) about the active axis must satisfy the cross-section capacity (M_c,Rd). The capacity depends on the section classification: Class 1 & 2 sections use plastic section modulus (W_pl), while Class 3 sections use elastic section modulus (W_el).',
    formulas: [
      'M_{c,Rd} = M_{pl,Rd} = \\frac{W_{pl} \\cdot f_y}{\\gamma_{M0}} \\quad \\text{(Class 1 and 2 cross-sections)}',
      'M_{c,Rd} = M_{el,Rd} = \\frac{W_{el} \\cdot f_y}{\\gamma_{M0}} \\quad \\text{(Class 3 cross-sections)}'
    ]
  },
  'cl-6-3-2': {
    id: 'cl-6-3-2',
    title: 'Lateral-Torsional Buckling of Beams',
    reference: 'EN 1993-1-1:2005 Cl 6.3.2',
    description: 'Beams subjected to bending about the major axis (y-y) that are not laterally restrained must be checked against lateral-torsional buckling. The design bending moment (M_Ed) must not exceed the lateral-torsional buckling resistance (M_b,Rd).',
    formulas: [
      'M_{b,Rd} = \\frac{\\chi_{LT} \\cdot W_y \\cdot f_y}{\\gamma_{M1}}',
      '\\chi_{LT} = \\frac{1}{\\Phi_{LT} + \\sqrt{\\Phi_{LT}^2 - \\bar{\\lambda}_{LT}^2}} \\leq 1.0',
      '\\Phi_{LT} = 0.5\\left[1 + \\alpha_{LT}(\\bar{\\lambda}_{LT} - 0.2) + \\bar{\\lambda}_{LT}^2\\right]',
      '\\bar{\\lambda}_{LT} = \\sqrt{\\frac{W_y \\cdot f_y}{M_{cr}}} \\quad \\text{(Non-dimensional LTB slenderness)}'
    ]
  },
  'cl-7-2': {
    id: 'cl-7-2',
    title: 'Serviceability Limit State - Deflection',
    reference: 'EN 1993-1-1:2005 Cl 7.2',
    description: 'Deflections of members under serviceability limit state (SLS) combinations must be restricted to ensure proper performance of partitions, finishes, and user comfort. Typical deflection limits (δ_limit) are defined by national annexes or standard defaults.',
    table: {
      headers: ['Member Type', 'Characteristic Load Combination (Total)', 'Variable Load Combination'],
      rows: [
        ['Roof Beams', 'L / 200', 'L / 250'],
        ['Floor Beams (General)', 'L / 250', 'L / 360'],
        ['Floor Beams supporting plaster/brittle finishes', 'L / 300', 'L / 500']
      ]
    }
  },
  'en-1990': {
    id: 'en-1990',
    title: 'ULS Load Combinations (EN 1990)',
    reference: 'EN 1990:2002 Clause 6.4.3',
    description: 'The Ultimate Limit State design values of actions are combined using load factors (γ) to account for uncertainty in action magnitudes. The fundamental ULS combination (Eq 6.10) combines permanent actions (G_k) and leading variable actions (Q_k).',
    formulas: [
      'E_d = \\sum \\gamma_{G,i} G_{k,i} + \\gamma_{Q,1} Q_{k,1} + \\sum \\gamma_{Q,j} \\psi_{0,j} Q_{k,j}',
      'E_d = 1.35 \\cdot G_k + 1.50 \\cdot Q_k \\quad \\text{(Simplified for typical buildings)}'
    ]
  },
  'annex-b': {
    id: 'annex-b',
    title: 'Interaction Factors (Annex B Method 2)',
    reference: 'EN 1993-1-1:2005 Annex B Table B.1',
    description: 'For members subjected to combined axial compression and bending, interaction factors (k_yy, k_yz, k_zy, k_zz) are determined based on equivalent uniform moment factors (C_my, C_mz) which account for the shape of the bending moment diagram.',
    formulas: [
      'k_{yy} = C_{my} \\left[1 + (\\bar{\\lambda}_y - 0.2)\\frac{N_{Ed}}{\\chi_y N_{Rk}/\\gamma_{M1}}\\right]',
      'k_{zz} = C_{mz} \\left[1 + (2\\bar{\\lambda}_z - 0.2)\\frac{N_{Ed}}{\\chi_z N_{Rk}/\\gamma_{M1}}\\right]',
      'k_{zy} = 0.6 \\cdot k_{zz} \\quad \\text{and} \\quad k_{yz} = 0.6 \\cdot k_{yy}'
    ]
  },
  'cl-6-3-3': {
    id: 'cl-6-3-3',
    title: 'Combined Bending & Axial Compression Check',
    reference: 'EN 1993-1-1:2005 Cl 6.3.3',
    description: 'Members subjected to both axial compression (N_Ed) and bending moments (M_y,Ed and M_z,Ed) must be checked against combined stability failure using double-interaction equations. The checks must satisfy stability about both principal axes.',
    formulas: [
      '\\frac{N_{Ed}}{\\chi_y N_{Rk}/\\gamma_{M1}} + k_{yy}\\frac{M_{y,Ed}}{\\chi_{LT} M_{y,Rk}/\\gamma_{M1}} + k_{yz}\\frac{M_{z,Ed}}{M_{z,Rk}/\\gamma_{M1}} \\leq 1.0',
      '\\frac{N_{Ed}}{\\chi_z N_{Rk}/\\gamma_{M1}} + k_{zy}\\frac{M_{y,Ed}}{\\chi_{LT} M_{y,Rk}/\\gamma_{M1}} + k_{zz}\\frac{M_{z,Ed}}{M_{z,Rk}/\\gamma_{M1}} \\leq 1.0'
    ]
  },
  'static-analysis': {
    id: 'static-analysis',
    title: 'Bending & Shear Static Analysis',
    reference: 'Structural Mechanics / Beam Theory',
    description: 'Design shear forces and bending moments are calculated for a simply supported beam with Span L under design uniform load w_Ed or design concentrated point load P_Ed.',
    formulas: [
      'M_{Ed} = \\frac{w_{Ed} \\cdot L^2}{8} \\quad \\text{(Bending moment under UDL)}',
      'V_{Ed} = \\frac{w_{Ed} \\cdot L}{2} \\quad \\text{(Shear force under UDL)}',
      'M_{Ed} = \\frac{P_{Ed} \\cdot L}{4} \\quad \\text{(Bending moment under Point Load)}',
      'V_{Ed} = \\frac{P_{Ed}}{2} \\quad \\text{(Shear force under Point Load)}'
    ]
  }
};

export function getClauseDetail(rawClause: string): ClauseDetail | null {
  if (!rawClause) return null;
  const normalized = rawClause.toLowerCase().replace(/\s+/g, '');
  
  if (normalized.includes('3.2')) {
    return CLAUSE_REGISTRY['cl-3-2'];
  }
  if (normalized.includes('6.2.2.2')) {
    return CLAUSE_REGISTRY['cl-6-2-2-2'];
  }
  if (normalized.includes('6.2.3')) {
    return CLAUSE_REGISTRY['cl-6-2-3'];
  }
  if (normalized.includes('1-8') || normalized.includes('t3.1') || normalized.includes('clearance')) {
    return CLAUSE_REGISTRY['ec3-1-8-t3-1'];
  }
  if (normalized.includes('6.2.4')) {
    return CLAUSE_REGISTRY['cl-6-2-4'];
  }
  if (normalized.includes('6.3.1.3')) {
    return CLAUSE_REGISTRY['cl-6-3-1-3'];
  }
  if (normalized.includes('6.3.1.2') || normalized.includes('table6.2')) {
    return CLAUSE_REGISTRY['cl-6-3-1-2'];
  }
  if (normalized.includes('6.3.1.1')) {
    return CLAUSE_REGISTRY['cl-6-3-1']; // Buckling resistance (cl-6-3-1 contains Eq 6.47)
  }
  if (normalized.includes('6.3.1')) {
    return CLAUSE_REGISTRY['cl-6-3-1'];
  }
  if (normalized.includes('5.2') || normalized.includes('5.5') || normalized.includes('classification')) {
    return CLAUSE_REGISTRY['cl-5-5'];
  }
  if (normalized.includes('6.2.6')) {
    return CLAUSE_REGISTRY['cl-6-2-6'];
  }
  if (normalized.includes('6.2.5')) {
    return CLAUSE_REGISTRY['cl-6-2-5'];
  }
  if (normalized.includes('6.3.2')) {
    return CLAUSE_REGISTRY['cl-6-3-2'];
  }
  if (normalized.includes('7.2')) {
    return CLAUSE_REGISTRY['cl-7-2'];
  }
  if (normalized.includes('1990')) {
    return CLAUSE_REGISTRY['en-1990'];
  }
  if (normalized.includes('annexb') || normalized.includes('tableb.1')) {
    return CLAUSE_REGISTRY['annex-b'];
  }
  if (normalized.includes('6.3.3') || normalized.includes('6.61') || normalized.includes('6.62')) {
    return CLAUSE_REGISTRY['cl-6-3-3'];
  }
  if (normalized.includes('static')) {
    return CLAUSE_REGISTRY['static-analysis'];
  }
  
  return null;
}
