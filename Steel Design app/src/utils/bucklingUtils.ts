import type { SteelSection } from '@/data/steelSections';

export type BucklingCurve = 'a0' | 'a' | 'b' | 'c' | 'd';

/** EC3-1-1 Table 6.2 – Imperfection factors */
export const IMPERFECTION_FACTORS: Record<BucklingCurve, number> = {
  'a0': 0.13,
  'a':  0.21,
  'b':  0.34,
  'c':  0.49,
  'd':  0.76,
};

/**
 * Buckling curve selection per EC3-1-1 Table 6.2
 * Rolled I / H sections:
 *   h/b > 1.2:  tf ≤ 40mm → y:a, z:b
 *               40 < tf ≤ 100mm → y:b, z:c
 *   h/b ≤ 1.2:  tf ≤ 40mm → y:b, z:c
 *               40 < tf ≤ 100mm → y:c, z:d
 * Hollow sections (hot-finished) → a
 */
export function getBucklingCurves(
  section: SteelSection,
  grade?: string
): { y: BucklingCurve; z: BucklingCurve } {
  const isHighStrength = grade === 'S420' || grade === 'S460';

  if (section.type === 'UB' || section.type === 'UC') {
    const ratio = section.h / section.b;
    const tf = section.tf;

    let curves: { y: BucklingCurve; z: BucklingCurve };

    if (ratio > 1.2) {
      if (tf <= 40)       curves = { y: 'a', z: 'b' };
      else if (tf <= 100) curves = { y: 'b', z: 'c' };
      else                curves = { y: 'd', z: 'd' };
    } else {
      if (tf <= 40)       curves = { y: 'b', z: 'c' };
      else if (tf <= 100) curves = { y: 'c', z: 'd' };
      else                curves = { y: 'd', z: 'd' };
    }

    // For S420/S460 rolled sections – curves shift one level (EC3-1-1 Note to Table 6.2)
    if (isHighStrength) {
      const shift: Record<BucklingCurve, BucklingCurve> = { a0: 'a0', a: 'a0', b: 'a', c: 'b', d: 'c' };
      curves = { y: shift[curves.y], z: shift[curves.z] };
    }

    return curves;
  }

  if (section.type === 'RHS' || section.type === 'SHS' || section.type === 'CHS') {
    return { y: 'a', z: 'a' }; // hot-finished hollow sections
  }

  return { y: 'c', z: 'c' }; // default (angles, cold-formed)
}

/**
 * φ = 0.5 × [1 + α(λ̄ − 0.2) + λ̄²]
 * EC3-1-1 Cl 6.3.1.2 Eq.(6.49)
 */
export function calculatePhi(lambdaBar: number, alpha: number): number {
  return 0.5 * (1 + alpha * (lambdaBar - 0.2) + Math.pow(lambdaBar, 2));
}

/**
 * χ = 1 / [φ + √(φ² − λ̄²)]  ≤ 1.0
 * EC3-1-1 Cl 6.3.1.2 Eq.(6.49)
 */
export function calculateChi(phi: number, lambdaBar: number): number {
  const chi = 1 / (phi + Math.sqrt(Math.max(0, Math.pow(phi, 2) - Math.pow(lambdaBar, 2))));
  return Math.min(1.0, chi);
}
