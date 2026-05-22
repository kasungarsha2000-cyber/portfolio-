import type { SteelSection } from '@/data/steelSections';
import type { SteelGrade } from '@/store/steelStore';
import { getMaterialProperties } from './materialUtils';
import { ClassificationEngine } from './classificationEngine';
import type { SectionClass } from './classificationEngine';
import { calculateMcr, getLTBCurve, calculatePhiLT, calculateChiLT } from './ltbUtils';

export interface FlexuralDesignInputs {
  span: number;           // m
  loadingType: 'udl' | 'point-mid';
  gk: number;             // kN/m (or kN for point)
  qk: number;             // kN/m (or kN for point)
  isFullyRestrained: boolean;
  lc: number;             // LTB unrestrained length (m)
  section: SteelSection;
  grade: SteelGrade;
}

export interface FlexuralDesignResults {
  // Applied loads
  wEd: number;      // kN/m design load (ULS)
  wSLS: number;     // kN/m service load (SLS)
  mEd: number;      // kNm design bending moment
  vEd: number;      // kN design shear
  // Section properties
  fy: number;
  epsilon: number;
  sectionClass: SectionClass;
  Wy: number;       // mm³ Wpl or Wel depending on class
  Av: number;       // mm² shear area
  // Resistance
  vPlRd: number;    // kN shear resistance
  mcRd: number;     // kNm cross-section moment resistance
  // LTB
  mcr: number;      // kNm elastic critical moment
  lambdaBarLT: number;
  phiLT: number;
  chiLT: number;
  mbRd: number;     // kNm LTB moment resistance (= mcRd if fully restrained)
  // Deflection (SLS)
  deltaMax: number; // mm maximum deflection
  deltaLimit: number; // mm L/360
  // Utilisations
  utilization: {
    moment: number;
    shear: number;
    buckling: number;
    deflection: number;
    overall: number;
  };
  isPass: boolean;
}

export function calculateFlexuralResistance(
  inputs: FlexuralDesignInputs,
  gammaM0: number,
  gammaM1: number
): FlexuralDesignResults {
  const { span, loadingType, gk, qk, isFullyRestrained, lc, section, grade } = inputs;

  const { fy } = getMaterialProperties(grade, Math.max(section.tf, section.tw));
  const epsilon = Math.sqrt(235 / fy);
  const E = 210_000; // N/mm²

  // ──────────────────────────────────────────
  // 1. ULS Design Loads  EN 1990 Eq.(6.10)
  //    wEd = 1.35Gk + 1.5Qk
  // ──────────────────────────────────────────
  const wEd  = 1.35 * gk + 1.5 * qk; // kN/m or kN
  const wSLS = gk + qk;               // kN/m or kN (SLS characteristic)

  let mEd = 0;
  let vEd = 0;
  let deltaMax = 0;

  if (loadingType === 'udl') {
    // Simply supported beam with UDL
    mEd     = (wEd  * span * span) / 8;                                    // kNm
    vEd     = (wEd  * span) / 2;                                            // kN
    // δmax = 5wL⁴/(384EI) — w in N/mm, L in mm, E in N/mm², I in mm⁴
    deltaMax = (5 * (wSLS / 1000) * Math.pow(span * 1000, 4)) / (384 * E * section.Iy); // mm
  } else if (loadingType === 'point-mid') {
    // Simply supported beam with central point load P = wEd (kN)
    mEd     = (wEd  * span) / 4;                                            // kNm
    vEd     = wEd  / 2;                                                     // kN
    // δmax = PL³/(48EI) — P in N, L in mm
    deltaMax = ((wSLS * 1000) * Math.pow(span * 1000, 3)) / (48 * E * section.Iy); // mm
  }

  // ──────────────────────────────────────────
  // 2. Cross-Section Classification  EC3-1-1 Cl 5.5
  // ──────────────────────────────────────────
  const classResult = ClassificationEngine.classify(section, fy, 'bending');
  const sectionClass = classResult.overallClass;

  // Design modulus
  const Wy = sectionClass <= 2 ? section.Wpl_y : section.Wel_y; // mm³

  // ──────────────────────────────────────────
  // 3. Shear Resistance  EC3-1-1 Cl 6.2.6
  //    VplRd = Av × (fy/√3) / γM0
  //    Av for rolled I/H = A − 2btf + (tw + 2r)tf  Cl 6.2.6(3)
  // ──────────────────────────────────────────
  const Av = section.A - 2 * section.b * section.tf + (section.tw + 2 * section.r) * section.tf;
  const vPlRd = (Av * (fy / Math.sqrt(3))) / (gammaM0 * 1000); // kN

  // ──────────────────────────────────────────
  // 4. Moment Resistance (Cross-Section)  EC3-1-1 Cl 6.2.5
  //    Class 1 & 2: McRd = Wpl,y × fy / γM0
  //    Class 3:     McRd = Wel,y × fy / γM0
  // ──────────────────────────────────────────
  const mcRd = (Wy * fy) / (gammaM0 * 1e6); // kNm

  // ──────────────────────────────────────────
  // 5. Lateral-Torsional Buckling  EC3-1-1 Cl 6.3.2
  //    (only if beam is not fully restrained)
  // ──────────────────────────────────────────
  let mbRd = mcRd;
  let mcr  = 0;
  let lambdaBarLT = 0;
  let phiLT = 0;
  let chiLT = 1.0;

  if (!isFullyRestrained) {
    // Elastic critical moment (C1 = 1.0 for uniform moment – conservative)
    mcr = calculateMcr(section, lc, 1.0);

    // Non-dimensional slenderness  Eq.(6.55)
    lambdaBarLT = Math.sqrt((Wy * fy) / (mcr * 1e6));

    // If λ̄LT ≤ 0.2 or Mcr/McRd > 1: no LTB reduction (Cl 6.3.2.2(4))
    if (lambdaBarLT <= 0.2) {
      chiLT = 1.0;
      phiLT = 0;
    } else {
      const { alphaLT } = getLTBCurve(section);
      phiLT = calculatePhiLT(lambdaBarLT, alphaLT);
      chiLT = calculateChiLT(phiLT, lambdaBarLT);
    }

    // Design buckling moment resistance  Eq.(6.55)
    mbRd = (chiLT * Wy * fy) / (gammaM1 * 1e6); // kNm
  }

  // ──────────────────────────────────────────
  // 6. Deflection (SLS)  EC3-1-1 Cl 7.2
  //    Limit: L/360 for imposed-load deflection (recommended)
  // ──────────────────────────────────────────
  const deltaLimit = (span * 1000) / 360; // mm

  // ──────────────────────────────────────────
  // 7. Utilisation Ratios
  // ──────────────────────────────────────────
  const utilMoment    = mEd / (isFullyRestrained ? mcRd : mbRd);
  const utilShear     = vEd / vPlRd;
  const utilBuckling  = isFullyRestrained ? 0 : mEd / mbRd; // same as utilMoment when not restrained
  const utilDeflection = deltaMax / deltaLimit;
  const overall = Math.max(utilMoment, utilShear, isFullyRestrained ? 0 : utilBuckling, utilDeflection);

  return {
    wEd, wSLS, mEd, vEd,
    fy, epsilon, sectionClass, Wy, Av,
    vPlRd, mcRd,
    mcr, lambdaBarLT, phiLT, chiLT, mbRd,
    deltaMax, deltaLimit,
    utilization: {
      moment: utilMoment,
      shear: utilShear,
      buckling: utilBuckling,
      deflection: utilDeflection,
      overall,
    },
    isPass: overall <= 1.0,
  };
}
