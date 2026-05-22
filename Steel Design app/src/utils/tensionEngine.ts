import type { SteelSection } from '@/data/steelSections';
import type { SteelGrade } from '@/store/steelStore';
import { getMaterialProperties, getEpsilon } from './materialUtils';

export interface TensionDesignInputs {
  gk: number;           // kN
  qk: number;           // kN
  section: SteelSection;
  grade: SteelGrade;
  connectionType: 'welded' | 'bolted';
  sectionConfig: 'full' | 'bolted-connection' | 'angle-one-leg';

  // Bolted details
  numBoltRows: number;
  boltDiameter: number;   // mm (M16, M20, M24 …)
  numBoltsPerRow: number;
  p1: number;             // pitch parallel to load (mm)
  p2: number;             // pitch transverse (mm)
  e1: number;             // end distance parallel to load (mm)
  e2: number;             // edge distance transverse to load (mm)

  // Angle details
  legConnected: 'longer' | 'shorter';
  isEccentric: boolean;
}

export interface TensionDesignResults {
  fy: number;
  fu: number;
  epsilon: number;
  nEd: number;
  ag: number;
  d0: number;        // hole diameter
  anet: number;
  beta: number;      // reduction factor for angles
  nPlRd: number;     // kN
  nURd: number;      // kN
  veffRd: number;    // kN – block tearing
  ntRd: number;      // kN governing
  utilization: number;
  isPass: boolean;
  // intermediate values for display
  t_used: number;    // thickness used for net area
  numBoltsInLine: number;
}

export function calculateTensionResistance(
  inputs: TensionDesignInputs,
  gammaM0: number,
  gammaM2: number
): TensionDesignResults {
  const { section, grade, connectionType, sectionConfig, boltDiameter, numBoltsPerRow, numBoltRows } = inputs;

  // ──────────────────────────────────────────
  // 1. Material Properties  EC3-1-1 Cl 3.2
  // ──────────────────────────────────────────
  const { fy, fu } = getMaterialProperties(grade, Math.max(section.tf, section.tw));
  const epsilon = getEpsilon(fy);
  const nEd = 1.35 * inputs.gk + 1.5 * inputs.qk;

  // ──────────────────────────────────────────
  // 2. Gross Area  EC3-1-1 Cl 6.2.3
  // ──────────────────────────────────────────
  const ag = section.A; // mm²

  // ──────────────────────────────────────────
  // 3. Hole Diameter  EC3-1-1 Cl 6.2.2.2 (ref. EC3-1-8 Cl 3.6)
  //    d0 = dbolt + 1 mm (normal clearance holes acc. EN ISO 286)
  //    Use +2 mm for standard clearance per EC3-1-8 Table 3.1
  // ──────────────────────────────────────────
  const d0 = boltDiameter <= 24 ? boltDiameter + 2 : boltDiameter + 3;

  // ──────────────────────────────────────────
  // 4. Net Area  EC3-1-1 Cl 6.2.2.2
  //    Anet = Ag − n × d0 × t
  //    For I/H sections bolted through flanges, t = tf
  //    For angles bolted through one leg, t = leg thickness (tw for L sections)
  // ──────────────────────────────────────────
  let anet = ag;
  const t_used = section.type === 'L' ? section.tw : section.tf;

  if (connectionType === 'bolted') {
    anet = ag - numBoltsPerRow * d0 * t_used;
    // Ensure anet is positive
    anet = Math.max(anet, 0.1 * ag);
  }

  // ──────────────────────────────────────────
  // 5. β factor for angles – EC3-1-8 Table 3.8
  //    (angles connected by one leg)
  // ──────────────────────────────────────────
  let beta = 1.0;
  if (sectionConfig === 'angle-one-leg') {
    if (numBoltRows === 1)      beta = 0.40;
    else if (numBoltRows === 2) beta = 0.70;
    else                        beta = 0.65; // ≥ 3 rows
  }

  // ──────────────────────────────────────────
  // 6. Design Plastic Resistance  EC3-1-1 Cl 6.2.3 Eq.(6.6)
  //    Npl,Rd = A × fy / γM0
  // ──────────────────────────────────────────
  const nPlRd = (ag * fy) / (gammaM0 * 1000); // kN

  // ──────────────────────────────────────────
  // 7. Design Ultimate Resistance  EC3-1-1 Cl 6.2.3 Eq.(6.7)
  //    Nu,Rd = 0.9 × Anet × fu / γM2
  //    For angle one-leg: Nu,Rd = β × Anet × fu / γM2
  // ──────────────────────────────────────────
  let nURd: number;
  if (sectionConfig === 'angle-one-leg') {
    nURd = (beta * anet * fu) / (gammaM2 * 1000);
  } else {
    nURd = (0.9 * anet * fu) / (gammaM2 * 1000);
  }

  // ──────────────────────────────────────────
  // 8. Block Tearing  EC3-1-1 Cl 6.2.4 Eq.(6.10a)
  //    Veff,1,Rd = fu × Ant / γM2 + (1/√3) × fy × Anv / γM0
  //    Simplified: using assumed e1=40mm, p1 pitch
  //    Ant = net area in tension = 1 bolt row × (e2 - d0/2) × t
  //    Anv = net area in shear  = (n-1 rows) × p1 × t - (n-1) × d0 × t + e1 × t
  //    For simplicity: Veff,Rd ≈ 0.5 × fu × Ant/γM2 + (1/√3) × fy × Anv/γM0
  // ──────────────────────────────────────────
  let veffRd = Infinity; // default when not applicable
  if (connectionType === 'bolted' && numBoltRows >= 1) {
    const e1 = inputs.e1 || 40;
    const e2 = inputs.e2 || 40;
    const p1 = inputs.p1 || 60;

    const Ant = (e2 - 0.5 * d0) * t_used;
    const Anv = (numBoltRows - 1 >= 0 ? (numBoltRows * p1 - (numBoltRows - 0.5) * d0 + e1) : e1) * t_used;
    veffRd = (fu * Ant) / (gammaM2 * 1000) + (fy / Math.sqrt(3)) * Anv / (gammaM0 * 1000);
  }

  // ──────────────────────────────────────────
  // 9. Governing Resistance  EC3-1-1 Cl 6.2.3
  //    Nt,Rd = min(Npl,Rd, Nu,Rd)
  // ──────────────────────────────────────────
  const ntRd = Math.min(nPlRd, nURd);
  const utilization = nEd / ntRd;
  const isPass = utilization <= 1.0;

  return {
    fy, fu, epsilon, nEd, ag, d0, anet, beta,
    nPlRd, nURd, veffRd, ntRd,
    utilization, isPass,
    t_used,
    numBoltsInLine: numBoltsPerRow,
  };
}
