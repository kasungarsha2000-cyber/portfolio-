import type { SteelSection } from '@/data/steelSections';

/**
 * Elastic critical moment Mcr for uniform bending
 * EC3-1-1 Annex F (informative) / NCCI SN003
 * Mcr = C1 × (π²EIz/L²) × √[ (Iw/Iz) + (L²GIt)/(π²EIz) ]
 * 
 * @param section    steel section
 * @param Lc         LTB unrestrained length (m)
 * @param C1         equivalent uniform moment factor (default 1.0 = uniform moment, worst case)
 * @returns Mcr in kNm
 */
export function calculateMcr(section: SteelSection, Lc: number, C1: number = 1.0): number {
  const E  = 210_000;    // N/mm²
  const G  = 80_770;     // N/mm² (shear modulus)
  const Iz = section.Iz; // mm⁴
  const It = section.It; // mm⁴
  const Iw = section.Iw; // mm⁶
  const L  = Lc * 1000;  // convert m → mm

  const pi2 = Math.PI * Math.PI;

  // Term 1: π²EIz/L²  [N]
  const term1 = (pi2 * E * Iz) / (L * L);

  // Under the square root:
  //   (Iw/Iz) has units mm²
  //   L²GIt/(π²EIz) has units mm²
  const underRoot = (Iw / Iz) + ((L * L * G * It) / (pi2 * E * Iz));

  // Mcr in N·mm → convert to kNm
  const mcr_Nmm = C1 * term1 * Math.sqrt(Math.max(0, underRoot));
  return mcr_Nmm / 1_000_000; // kNm
}

/**
 * LTB imperfection factor and buckling curve
 * EC3-1-1 Table 6.4 and Cl 6.3.2.2
 * 
 * h/b ≤ 2:  curve b → αLT = 0.34
 * h/b > 2:  curve c → αLT = 0.49
 */
export function getLTBCurve(section: SteelSection): { curve: 'a' | 'b' | 'c' | 'd'; alphaLT: number } {
  if (section.type === 'UB' || section.type === 'UC') {
    const ratio = section.h / section.b;
    if (ratio <= 2) return { curve: 'b', alphaLT: 0.34 };
    return { curve: 'c', alphaLT: 0.49 };
  }
  // CHS, SHS, RHS are not susceptible to LTB when bending about the major axis
  // (or minor axis), so χLT = 1.0. Return curve 'a' as placeholder.
  return { curve: 'a', alphaLT: 0.21 };
}

/**
 * φLT = 0.5 × [1 + αLT(λ̄LT − 0.2) + λ̄LT²]
 * EC3-1-1 Cl 6.3.2.2 Eq.(6.56)
 */
export function calculatePhiLT(lambdaBarLT: number, alphaLT: number): number {
  return 0.5 * (1 + alphaLT * (lambdaBarLT - 0.2) + lambdaBarLT * lambdaBarLT);
}

/**
 * χLT = 1 / [φLT + √(φLT² − λ̄LT²)]  ≤ 1.0
 * EC3-1-1 Cl 6.3.2.2 Eq.(6.56)
 */
export function calculateChiLT(phiLT: number, lambdaBarLT: number): number {
  const chiLT = 1 / (phiLT + Math.sqrt(Math.max(0, phiLT * phiLT - lambdaBarLT * lambdaBarLT)));
  return Math.min(1.0, chiLT);
}
