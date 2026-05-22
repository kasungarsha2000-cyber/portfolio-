import type { SteelGrade } from '@/store/steelStore';

export interface MaterialProperties {
  fy: number;
  fu: number;
}

/**
 * Design yield strength fy and ultimate strength fu
 * per EN 1993-1-1:2005 Table 3.1 (based on EN 10025-2)
 * thickness in mm (use max of tf, tw)
 */
export function getMaterialProperties(grade: SteelGrade, thickness: number): MaterialProperties {
  if (grade === 'S235') {
    return {
      fy: thickness <= 40 ? 235 : 215,
      fu: thickness <= 40 ? 360 : 340,
    };
  }
  if (grade === 'S275') {
    return {
      fy: thickness <= 40 ? 275 : 255,
      fu: thickness <= 40 ? 430 : 410,
    };
  }
  if (grade === 'S355') {
    return {
      fy: thickness <= 40 ? 355 : 335,
      fu: thickness <= 40 ? 490 : 470,
    };
  }
  if (grade === 'S420') {
    return {
      fy: thickness <= 40 ? 420 : 390,
      fu: thickness <= 40 ? 520 : 500,
    };
  }
  if (grade === 'S460') {
    return {
      fy: thickness <= 40 ? 460 : 430,
      fu: thickness <= 40 ? 540 : 530,
    };
  }
  // Default to S275
  return { fy: 275, fu: 430 };
}

/** ε = √(235/fy)  per EC3 Cl 5.5 Table 5.2 */
export function getEpsilon(fy: number): number {
  return Math.sqrt(235 / fy);
}
