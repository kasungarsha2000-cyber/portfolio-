import type { SteelSection } from '@/data/steelSections';
import type { SteelGrade } from '@/store/steelStore';
import { calculateCompressionResistance } from './compressionEngine';
import { getMaterialProperties } from './materialUtils';
import { ClassificationEngine } from './classificationEngine';
import { calculateMcr, getLTBCurve, calculatePhiLT, calculateChiLT } from './ltbUtils';

export interface CombinedDesignInputs {
  nEd: number;     // kN   axial compression
  myEd: number;    // kNm  major-axis bending
  mzEd: number;    // kNm  minor-axis bending
  length: number;  // m
  kcy: number;     // effective length factor y
  kcz: number;     // effective length factor z
  lc: number;      // LTB restraint length (m)
  section: SteelSection;
  grade: SteelGrade;
}

export interface CombinedDesignResults {
  // Individual resistances
  NbRd_y: number;   // kN  buckling resistance y-axis
  NbRd_z: number;   // kN  buckling resistance z-axis
  McRd: number;     // kNm cross-section moment resistance
  MbRd: number;     // kNm LTB moment resistance
  MzRd: number;     // kNm z-axis moment resistance
  chiLT: number;
  lambdaBarLT: number;
  phiLT: number;
  // Interaction factors (Annex B – Method 2)
  Cmy: number;
  Cmz: number;
  CmLT: number;
  kyy: number;
  kyz: number;
  kzy: number;
  kzz: number;
  // Interaction checks
  utilization1: number;  // Eq 6.61
  utilization2: number;  // Eq 6.62
  overallUtilization: number;
  isPass: boolean;
  // Sub-results for display
  compRes: any;
  fy: number;
}

export function calculateCombinedActions(
  inputs: CombinedDesignInputs,
  gammaM0: number,
  gammaM1: number
): CombinedDesignResults {
  const { nEd, myEd, mzEd, length, kcy, kcz, lc, section, grade } = inputs;

  // ──────────────────────────────────────────
  // 1. Material & Section Properties
  // ──────────────────────────────────────────
  const { fy, fu } = getMaterialProperties(grade, Math.max(section.tf, section.tw));
  const classResult = ClassificationEngine.classify(section, fy, 'bending');
  const sectionClass = classResult.overallClass;
  const Wy = sectionClass <= 2 ? section.Wpl_y : section.Wel_y;
  const Wz = sectionClass <= 2 ? section.Wpl_z : section.Wel_z;

  // ──────────────────────────────────────────
  // 2. Compression Buckling Resistances
  //    NbRd,y  and  NbRd,z  per EC3-1-1 Cl 6.3.1
  // ──────────────────────────────────────────
  const compRes = calculateCompressionResistance(
    { nEd, length, kcy, kcz, section, grade },
    gammaM0,
    gammaM1
  );
  const NbRd_y = compRes.y.nbRd_axis; // kN
  const NbRd_z = compRes.z.nbRd_axis; // kN

  // Characteristic values (without γM1)
  const NRk  = (section.A * fy) / 1000;        // kN
  const MyRk = (Wy * fy) / 1e6;                // kNm
  const MzRk = (Wz * fy) / 1e6;               // kNm

  // ──────────────────────────────────────────
  // 3. Cross-Section Moment Resistance  EC3-1-1 Cl 6.2.5
  // ──────────────────────────────────────────
  const McRd = (Wy * fy) / (gammaM0 * 1e6); // kNm
  const MzRd = (Wz * fy) / (gammaM0 * 1e6); // kNm

  // ──────────────────────────────────────────
  // 4. LTB Moment Resistance  EC3-1-1 Cl 6.3.2
  // ──────────────────────────────────────────
  const mcr = calculateMcr(section, lc, 1.0);
  const lambdaBarLT = Math.sqrt((Wy * fy) / (mcr * 1e6));
  let phiLT = 0;
  let chiLT = 1.0;
  if (lambdaBarLT > 0.2) {
    const { alphaLT } = getLTBCurve(section);
    phiLT = calculatePhiLT(lambdaBarLT, alphaLT);
    chiLT = calculateChiLT(phiLT, lambdaBarLT);
  }
  const MbRd = (chiLT * Wy * fy) / (gammaM1 * 1e6); // kNm

  // ──────────────────────────────────────────
  // 5. Equivalent Uniform Moment Factors  EC3-1-1 Annex B Table B.3
  //    Conservative defaults:
  //    Cmy = 0.9 for member with end moments (linear moment diagram, ψ variable)
  //    Cmz = 0.9
  //    CmLT = 0.6  (for LTB interaction term)
  //    Note: for uniform moment use 1.0 (most conservative)
  // ──────────────────────────────────────────
  const Cmy  = 0.9;
  const Cmz  = 0.9;
  const CmLT = 0.9;

  const N_Ed  = Math.abs(nEd);
  const My_Ed = Math.abs(myEd);
  const Mz_Ed = Math.abs(mzEd);

  // ──────────────────────────────────────────
  // 6. Interaction Factors  EC3-1-1 Annex B Table B.1 (Method 2)
  //
  //    kyy = Cmy × [1 + (λ̄y − 0.2) × NEd/(χy NRk/γM1)]  ≤ Cmy[1 + 0.8 NEd/(χy NRk/γM1)]
  //    kzz = Cmz × [1 + (2λ̄z − 0.2) × NEd/(χz NRk/γM1)] ≤ Cmz[1 + 1.4 NEd/(χz NRk/γM1)]
  //    kzy = 0.6 × kzz  (Table B.2, Class 1/2, general)
  //    kyz = 0.6 × kyy  (Table B.2)
  // ──────────────────────────────────────────
  const chi_y = compRes.y.chi;
  const chi_z = compRes.z.chi;
  const lBar_y = compRes.y.lambdaBar;
  const lBar_z = compRes.z.lambdaBar;

  const nRelY = N_Ed / (chi_y * NRk / gammaM1);
  const nRelZ = N_Ed / (chi_z * NRk / gammaM1);

  const kyy_raw   = Cmy * (1 + (lBar_y - 0.2) * nRelY);
  const kyy_lim   = Cmy * (1 + 0.8 * nRelY);
  const kyy       = Math.min(kyy_raw, kyy_lim);

  const kzz_raw   = Cmz * (1 + (2 * lBar_z - 0.2) * nRelZ);
  const kzz_lim   = Cmz * (1 + 1.4 * nRelZ);
  const kzz       = Math.min(kzz_raw, kzz_lim);

  const kzy       = 0.6 * kzz;
  const kyz       = 0.6 * kyy;

  // ──────────────────────────────────────────
  // 7. Interaction Verification  EC3-1-1 Cl 6.3.3 Eq.(6.61) & (6.62)
  //
  //    Eq. 6.61:
  //    NEd/(χy NRk/γM1) + kyy My,Ed/(χLT MyRk/γM1) + kyz Mz,Ed/(MzRk/γM1) ≤ 1
  //
  //    Eq. 6.62:
  //    NEd/(χz NRk/γM1) + kzy My,Ed/(χLT MyRk/γM1) + kzz Mz,Ed/(MzRk/γM1) ≤ 1
  // ──────────────────────────────────────────
  const util1 =
    (N_Ed / (chi_y * NRk / gammaM1)) +
    (kyy * My_Ed / (chiLT * MyRk / gammaM1)) +
    (kyz * Mz_Ed / (MzRk / gammaM1));

  const util2 =
    (N_Ed / (chi_z * NRk / gammaM1)) +
    (kzy * My_Ed / (chiLT * MyRk / gammaM1)) +
    (kzz * Mz_Ed / (MzRk / gammaM1));

  const overallUtilization = Math.max(util1, util2);

  return {
    NbRd_y, NbRd_z,
    McRd, MbRd, MzRd,
    chiLT, lambdaBarLT, phiLT,
    Cmy, Cmz, CmLT,
    kyy, kyz, kzy, kzz,
    utilization1: util1,
    utilization2: util2,
    overallUtilization,
    isPass: overallUtilization <= 1.0,
    compRes,
    fy,
  };
}
