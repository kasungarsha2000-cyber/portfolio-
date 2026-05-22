import type { SteelSection } from '@/data/steelSections';
import type { SteelGrade } from '@/store/steelStore';
import { getMaterialProperties, getEpsilon } from './materialUtils';
import { getBucklingCurves, IMPERFECTION_FACTORS, calculatePhi, calculateChi } from './bucklingUtils';
import type { BucklingCurve } from './bucklingUtils';
import { ClassificationEngine } from './classificationEngine';
import type { SectionClass } from './classificationEngine';

export interface CompressionDesignInputs {
  nEd: number;       // kN
  length: number;    // m
  kcy: number;       // effective length factor y-axis
  kcz: number;       // effective length factor z-axis
  section: SteelSection;
  grade: SteelGrade;
}

export interface AxisResult {
  axis: 'y' | 'z';
  lcr: number;       // m  effective length
  lcr_mm: number;    // mm effective length
  lambda: number;    // geometric slenderness = Lcr/i
  lambda1: number;   // reference slenderness 93.9ε
  lambdaBar: number; // non-dimensional slenderness
  curve: BucklingCurve;
  alpha: number;
  phi: number;
  chi: number;
  nbRd_axis: number; // kN resistance for this axis
}

export interface CompressionDesignResults {
  fy: number;
  epsilon: number;
  lambda1: number;
  sectionClass: SectionClass;
  ncRd: number;      // kN  cross-section resistance
  y: AxisResult;
  z: AxisResult;
  governingAxis: 'y' | 'z';
  chi_min: number;
  nbRd: number;      // kN  governing buckling resistance
  utilization: number;
  isPass: boolean;
}

export function calculateCompressionResistance(
  inputs: CompressionDesignInputs,
  gammaM0: number,
  gammaM1: number
): CompressionDesignResults {
  const { nEd, length, kcy, kcz, section, grade } = inputs;

  // ──────────────────────────────────────────
  // 1. Material Properties  EC3-1-1 Cl 3.2
  // ──────────────────────────────────────────
  const { fy } = getMaterialProperties(grade, Math.max(section.tf, section.tw));
  const epsilon  = getEpsilon(fy);
  const E        = 210_000; // N/mm²

  // ──────────────────────────────────────────
  // 2. Cross-Section Classification  EC3-1-1 Cl 5.5
  // ──────────────────────────────────────────
  const classResult  = ClassificationEngine.classify(section, fy, 'compression');
  const sectionClass = classResult.overallClass;

  // ──────────────────────────────────────────
  // 3. Cross-Section Resistance  EC3-1-1 Cl 6.2.4
  //    NcRd = A × fy / γM0
  // ──────────────────────────────────────────
  const ncRd = (section.A * fy) / (gammaM0 * 1000); // kN

  // ──────────────────────────────────────────
  // 4. Reference Slenderness  EC3-1-1 Cl 6.3.1.3
  //    λ₁ = π × √(E/fy)  ≈ 93.9ε
  // ──────────────────────────────────────────
  const lambda1 = Math.PI * Math.sqrt(E / fy); // exact  ≈ 93.9ε

  // ──────────────────────────────────────────
  // 5. Buckling Curve Selection  EC3-1-1 Table 6.2
  // ──────────────────────────────────────────
  const curves = getBucklingCurves(section, grade);

  // ──────────────────────────────────────────
  // 6. Slenderness and Reduction Factor per Axis
  //    λ = Lcr / i
  //    λ̄ = λ / λ₁  (or equivalently √(A·fy / Ncr))
  //    Ncr = π²EI / Lcr²  (not used explicitly)
  // ──────────────────────────────────────────
  const calcAxis = (
    axis: 'y' | 'z',
    K: number,
    i_mm: number,
    curve: BucklingCurve
  ): AxisResult => {
    const lcr    = K * length;           // m
    const lcr_mm = lcr * 1000;           // mm
    const lambda    = lcr_mm / i_mm;     // dimensionless geometric slenderness
    const lambdaBar = lambda / lambda1;  // non-dimensional slenderness λ̄
    const alpha  = IMPERFECTION_FACTORS[curve];
    const phi    = calculatePhi(lambdaBar, alpha);
    const chi    = calculateChi(phi, lambdaBar);
    const nbRd_axis = (chi * section.A * fy) / (gammaM1 * 1000);
    return { axis, lcr, lcr_mm, lambda, lambda1, lambdaBar, curve, alpha, phi, chi, nbRd_axis };
  };

  const y = calcAxis('y', kcy, section.iy, curves.y);
  const z = calcAxis('z', kcz, section.iz, curves.z);

  // ──────────────────────────────────────────
  // 7. Governing Buckling Resistance  EC3-1-1 Cl 6.3.1.1
  //    Nb,Rd = χ_min × A × fy / γM1
  // ──────────────────────────────────────────
  const chi_min     = Math.min(y.chi, z.chi);
  const governingAxis = y.chi <= z.chi ? 'y' : 'z';
  const nbRd        = (chi_min * section.A * fy) / (gammaM1 * 1000); // kN

  const utilization = nEd / nbRd;
  const isPass      = utilization <= 1.0;

  return {
    fy, epsilon, lambda1, sectionClass,
    ncRd,
    y, z,
    governingAxis, chi_min, nbRd,
    utilization, isPass,
  };
}
