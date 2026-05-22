/**
 * Comprehensive Steel Sections Database (EN 10365 / BS 4-1)
 *
 * Covers all common section families a designer needs for tension,
 * compression, flexural and combined-action design to EN 1993-1-1.
 *
 *   • UB  — Universal Beams (I-section, h > b)
 *   • UC  — Universal Columns (H-section, h ≈ b)
 *   • UBP — Universal Bearing Piles
 *   • RHS — Rectangular Hollow Sections
 *   • SHS — Square Hollow Sections
 *   • CHS — Circular Hollow Sections
 *   • L   — Angle (equal & unequal legs)
 *   • C   — Parallel-flange Channels (PFC / UPE)
 *   • T   — Tee sections
 */

export type SectionType = 'UB' | 'UC' | 'UBP' | 'RHS' | 'SHS' | 'CHS' | 'L' | 'C' | 'T';

export interface SteelSection {
  id: string;
  name: string;
  type: SectionType;
  // ── Geometric properties ────────────────────────────────
  h: number;     // Total depth (or outside diameter for CHS)
  b: number;     // Total width (= h for SHS/CHS)
  tw: number;    // Web thickness (= wall thickness for hollow)
  tf: number;    // Flange thickness (= wall thickness for hollow)
  r: number;     // Root radius (or external corner radius for hollow)
  // For angles (L): leg2 thickness lives in tf; r = root radius
  // For channels (C): standard I-like properties used

  // ── Section properties ────────────────────────────────
  A: number;     // Area (mm²)
  Iy: number;    // Second moment of area, major axis (mm⁴)
  Iz: number;    // Second moment of area, minor axis (mm⁴)
  Wel_y: number; // Elastic section modulus, y-y (mm³)
  Wpl_y: number; // Plastic section modulus, y-y (mm³)
  Wel_z: number; // Elastic section modulus, z-z (mm³)
  Wpl_z: number; // Plastic section modulus, z-z (mm³)
  It: number;    // Torsional constant (mm⁴)
  Iw: number;    // Warping constant (mm⁶)
  iy: number;    // Radius of gyration, y-y (mm)
  iz: number;    // Radius of gyration, z-z (mm)
}

// ═══════════════════════════════════════════════════════════════
// UNIVERSAL BEAMS (UB)
// ═══════════════════════════════════════════════════════════════
export const UB_SECTIONS: SteelSection[] = [
  { id: 'ub-127-76-13',   name: '127×76×13 UB',   type: 'UB', h: 127.0, b: 76.0,  tw: 4.0,  tf: 7.6,  r: 7.6,  A: 1650,  Iy: 4.73e6,  Iz: 0.557e6, Wel_y: 74.5e3,  Wpl_y: 84.8e3,  Wel_z: 14.7e3, Wpl_z: 22.8e3, It: 25.0e3,  Iw: 2.11e9,  iy: 53.5,  iz: 18.4 },
  { id: 'ub-152-89-16',   name: '152×89×16 UB',   type: 'UB', h: 152.4, b: 88.7,  tw: 4.5,  tf: 7.7,  r: 7.6,  A: 2030,  Iy: 8.34e6,  Iz: 0.898e6, Wel_y: 109e3,   Wpl_y: 124e3,   Wel_z: 20.2e3, Wpl_z: 31.2e3, It: 31.6e3,  Iw: 4.69e9,  iy: 64.1,  iz: 21.0 },
  { id: 'ub-178-102-19',  name: '178×102×19 UB',  type: 'UB', h: 177.8, b: 101.2, tw: 4.8,  tf: 7.9,  r: 7.6,  A: 2430,  Iy: 13.6e6,  Iz: 1.37e6,  Wel_y: 153e3,   Wpl_y: 171e3,   Wel_z: 27.1e3, Wpl_z: 41.6e3, It: 38.7e3,  Iw: 9.83e9,  iy: 74.8,  iz: 23.7 },
  { id: 'ub-203-102-23',  name: '203×102×23 UB',  type: 'UB', h: 203.2, b: 101.6, tw: 5.4,  tf: 9.3,  r: 7.6,  A: 2940,  Iy: 21.1e6,  Iz: 1.64e6,  Wel_y: 207e3,   Wpl_y: 234e3,   Wel_z: 32.2e3, Wpl_z: 49.5e3, It: 82.2e3,  Iw: 15.3e9,  iy: 84.7,  iz: 23.6 },
  { id: 'ub-254-102-25',  name: '254×102×25 UB',  type: 'UB', h: 257.2, b: 101.9, tw: 6.0,  tf: 8.4,  r: 7.6,  A: 3200,  Iy: 34.0e6,  Iz: 1.49e6,  Wel_y: 265e3,   Wpl_y: 306e3,   Wel_z: 29.2e3, Wpl_z: 46.0e3, It: 67.1e3,  Iw: 23.3e9,  iy: 103.0, iz: 21.6 },
  { id: 'ub-305-127-37',  name: '305×127×37 UB',  type: 'UB', h: 304.4, b: 123.4, tw: 7.1,  tf: 10.7, r: 8.9,  A: 4710,  Iy: 71.6e6,  Iz: 3.36e6,  Wel_y: 470e3,   Wpl_y: 540e3,   Wel_z: 54.5e3, Wpl_z: 85.4e3, It: 148e3,   Iw: 73.4e9,  iy: 123.0, iz: 26.7 },
  { id: 'ub-305-165-40',  name: '305×165×40 UB',  type: 'UB', h: 303.4, b: 165.0, tw: 6.0,  tf: 10.2, r: 8.9,  A: 5130,  Iy: 85.0e6,  Iz: 7.64e6,  Wel_y: 561e3,   Wpl_y: 624e3,   Wel_z: 92.6e3, Wpl_z: 142e3,  It: 161e3,   Iw: 161e9,   iy: 129.0, iz: 38.6 },
  { id: 'ub-356-127-39',  name: '356×127×39 UB',  type: 'UB', h: 353.4, b: 126.0, tw: 6.6,  tf: 10.7, r: 8.9,  A: 4980,  Iy: 102e6,   Iz: 3.58e6,  Wel_y: 576e3,   Wpl_y: 659e3,   Wel_z: 56.8e3, Wpl_z: 89.1e3, It: 154e3,   Iw: 105e9,   iy: 143.0, iz: 26.8 },
  { id: 'ub-406-178-60',  name: '406×178×60 UB',  type: 'UB', h: 406.4, b: 177.9, tw: 7.9,  tf: 12.8, r: 10.2, A: 7600,  Iy: 215e6,   Iz: 12.0e6,  Wel_y: 1060e3,  Wpl_y: 1200e3,  Wel_z: 135e3,  Wpl_z: 209e3,  It: 333e3,   Iw: 466e9,   iy: 168.0, iz: 39.7 },
  { id: 'ub-457-191-82',  name: '457×191×82 UB',  type: 'UB', h: 460.0, b: 191.3, tw: 9.9,  tf: 16.0, r: 10.2, A: 10400, Iy: 370e6,   Iz: 18.7e6,  Wel_y: 1610e3,  Wpl_y: 1830e3,  Wel_z: 195e3,  Wpl_z: 305e3,  It: 757e3,   Iw: 902e9,   iy: 188.0, iz: 42.3 },
  { id: 'ub-533-210-92',  name: '533×210×92 UB',  type: 'UB', h: 533.1, b: 209.3, tw: 10.1, tf: 15.6, r: 12.7, A: 11700, Iy: 552e6,   Iz: 23.9e6,  Wel_y: 2070e3,  Wpl_y: 2360e3,  Wel_z: 228e3,  Wpl_z: 356e3,  It: 757e3,   Iw: 1600e9,  iy: 217.0, iz: 45.1 },
  { id: 'ub-610-229-125', name: '610×229×125 UB', type: 'UB', h: 612.2, b: 229.0, tw: 11.9, tf: 19.6, r: 12.7, A: 15900, Iy: 985e6,   Iz: 39.3e6,  Wel_y: 3220e3,  Wpl_y: 3680e3,  Wel_z: 343e3,  Wpl_z: 535e3,  It: 1550e3,  Iw: 3450e9,  iy: 249.0, iz: 49.7 },
  { id: 'ub-762-267-173', name: '762×267×173 UB', type: 'UB', h: 762.2, b: 266.7, tw: 14.3, tf: 21.6, r: 16.5, A: 22000, Iy: 2050e6,  Iz: 68.5e6,  Wel_y: 5380e3,  Wpl_y: 6200e3,  Wel_z: 514e3,  Wpl_z: 807e3,  It: 2670e3,  Iw: 9390e9,  iy: 305.0, iz: 55.8 },
  { id: 'ub-914-419-388', name: '914×419×388 UB', type: 'UB', h: 921.0, b: 420.5, tw: 21.4, tf: 36.6, r: 24.1, A: 49400, Iy: 7110e6,  Iz: 452e6,   Wel_y: 15400e3, Wpl_y: 17600e3, Wel_z: 2150e3, Wpl_z: 3340e3, It: 21600e3, Iw: 85900e9, iy: 379.0, iz: 95.7 },
];

// ═══════════════════════════════════════════════════════════════
// UNIVERSAL COLUMNS (UC)
// ═══════════════════════════════════════════════════════════════
export const UC_SECTIONS: SteelSection[] = [
  { id: 'uc-152-152-23',  name: '152×152×23 UC',  type: 'UC', h: 152.4, b: 152.2, tw: 5.8,  tf: 6.8,  r: 7.6,  A: 2920,  Iy: 12.5e6,  Iz: 4.00e6,  Wel_y: 164e3,   Wpl_y: 184e3,   Wel_z: 52.6e3, Wpl_z: 80.3e3, It: 46.5e3,  Iw: 21.1e9,  iy: 65.4,  iz: 37.0 },
  { id: 'uc-152-152-30',  name: '152×152×30 UC',  type: 'UC', h: 157.6, b: 152.9, tw: 6.5,  tf: 9.4,  r: 7.6,  A: 3830,  Iy: 17.5e6,  Iz: 5.61e6,  Wel_y: 222e3,   Wpl_y: 248e3,   Wel_z: 73.3e3, Wpl_z: 112e3,  It: 102e3,   Iw: 30.8e9,  iy: 67.6,  iz: 38.3 },
  { id: 'uc-203-203-46',  name: '203×203×46 UC',  type: 'UC', h: 203.2, b: 203.6, tw: 7.2,  tf: 11.0, r: 10.2, A: 5870,  Iy: 45.7e6,  Iz: 15.5e6,  Wel_y: 450e3,   Wpl_y: 497e3,   Wel_z: 152e3,  Wpl_z: 231e3,  It: 222e3,   Iw: 143e9,   iy: 88.2,  iz: 51.3 },
  { id: 'uc-203-203-60',  name: '203×203×60 UC',  type: 'UC', h: 209.6, b: 205.8, tw: 9.4,  tf: 14.2, r: 10.2, A: 7640,  Iy: 61.2e6,  Iz: 20.6e6,  Wel_y: 584e3,   Wpl_y: 656e3,   Wel_z: 201e3,  Wpl_z: 305e3,  It: 470e3,   Iw: 197e9,   iy: 89.5,  iz: 51.9 },
  { id: 'uc-254-254-73',  name: '254×254×73 UC',  type: 'UC', h: 254.1, b: 254.6, tw: 8.6,  tf: 14.2, r: 12.7, A: 9310,  Iy: 113e6,   Iz: 38.7e6,  Wel_y: 891e3,   Wpl_y: 990e3,   Wel_z: 305e3,  Wpl_z: 462e3,  It: 575e3,   Iw: 562e9,   iy: 110.0, iz: 64.5 },
  { id: 'uc-254-254-107', name: '254×254×107 UC', type: 'UC', h: 266.7, b: 258.8, tw: 12.8, tf: 20.5, r: 12.7, A: 13600, Iy: 175e6,   Iz: 59.2e6,  Wel_y: 1310e3,  Wpl_y: 1480e3,  Wel_z: 458e3,  Wpl_z: 697e3,  It: 1730e3,  Iw: 898e9,   iy: 113.0, iz: 65.9 },
  { id: 'uc-305-305-97',  name: '305×305×97 UC',  type: 'UC', h: 307.9, b: 305.3, tw: 9.9,  tf: 15.4, r: 15.2, A: 12300, Iy: 222e6,   Iz: 73.0e6,  Wel_y: 1440e3,  Wpl_y: 1590e3,  Wel_z: 478e3,  Wpl_z: 726e3,  It: 911e3,   Iw: 1560e9,  iy: 134.0, iz: 76.9 },
  { id: 'uc-305-305-137', name: '305×305×137 UC', type: 'UC', h: 320.5, b: 309.2, tw: 13.8, tf: 21.7, r: 15.2, A: 17500, Iy: 327e6,   Iz: 107e6,   Wel_y: 2040e3,  Wpl_y: 2300e3,  Wel_z: 692e3,  Wpl_z: 1050e3, It: 2490e3,  Iw: 2390e9,  iy: 137.0, iz: 78.3 },
  { id: 'uc-356-368-129', name: '356×368×129 UC', type: 'UC', h: 355.6, b: 368.6, tw: 10.4, tf: 17.5, r: 15.2, A: 16400, Iy: 403e6,   Iz: 146e6,   Wel_y: 2270e3,  Wpl_y: 2480e3,  Wel_z: 793e3,  Wpl_z: 1200e3, It: 1530e3,  Iw: 4180e9,  iy: 157.0, iz: 94.5 },
  { id: 'uc-356-406-340', name: '356×406×340 UC', type: 'UC', h: 406.4, b: 403.0, tw: 26.6, tf: 42.9, r: 15.2, A: 43300, Iy: 1230e6,  Iz: 469e6,   Wel_y: 6030e3,  Wpl_y: 6990e3,  Wel_z: 2330e3, Wpl_z: 3540e3, It: 26300e3, Iw: 16200e9, iy: 168.0, iz: 104.0 },
];

// ═══════════════════════════════════════════════════════════════
// SQUARE HOLLOW SECTIONS (SHS) — EN 10219
// ═══════════════════════════════════════════════════════════════
export const SHS_SECTIONS: SteelSection[] = [
  { id: 'shs-50-50-4',     name: '50×50×4 SHS',     type: 'SHS', h: 50,  b: 50,  tw: 4.0,  tf: 4.0,  r: 6.0,  A: 706,   Iy: 0.265e6, Iz: 0.265e6, Wel_y: 10.6e3, Wpl_y: 12.8e3, Wel_z: 10.6e3, Wpl_z: 12.8e3, It: 0.434e6, Iw: 0, iy: 19.4, iz: 19.4 },
  { id: 'shs-80-80-5',     name: '80×80×5 SHS',     type: 'SHS', h: 80,  b: 80,  tw: 5.0,  tf: 5.0,  r: 7.5,  A: 1470,  Iy: 1.41e6,  Iz: 1.41e6,  Wel_y: 35.2e3, Wpl_y: 41.9e3, Wel_z: 35.2e3, Wpl_z: 41.9e3, It: 2.28e6,  Iw: 0, iy: 31.0, iz: 31.0 },
  { id: 'shs-100-100-5',   name: '100×100×5 SHS',   type: 'SHS', h: 100, b: 100, tw: 5.0,  tf: 5.0,  r: 7.5,  A: 1870,  Iy: 2.79e6,  Iz: 2.79e6,  Wel_y: 55.8e3, Wpl_y: 65.8e3, Wel_z: 55.8e3, Wpl_z: 65.8e3, It: 4.41e6,  Iw: 0, iy: 38.6, iz: 38.6 },
  { id: 'shs-100-100-8',   name: '100×100×8 SHS',   type: 'SHS', h: 100, b: 100, tw: 8.0,  tf: 8.0,  r: 12,   A: 2880,  Iy: 4.08e6,  Iz: 4.08e6,  Wel_y: 81.5e3, Wpl_y: 99.9e3, Wel_z: 81.5e3, Wpl_z: 99.9e3, It: 6.78e6,  Iw: 0, iy: 37.6, iz: 37.6 },
  { id: 'shs-120-120-6.3', name: '120×120×6.3 SHS', type: 'SHS', h: 120, b: 120, tw: 6.3,  tf: 6.3,  r: 9.5,  A: 2840,  Iy: 6.21e6,  Iz: 6.21e6,  Wel_y: 104e3,  Wpl_y: 123e3,  Wel_z: 104e3,  Wpl_z: 123e3,  It: 9.81e6,  Iw: 0, iy: 46.7, iz: 46.7 },
  { id: 'shs-150-150-6.3', name: '150×150×6.3 SHS', type: 'SHS', h: 150, b: 150, tw: 6.3,  tf: 6.3,  r: 9.5,  A: 3590,  Iy: 12.5e6,  Iz: 12.5e6,  Wel_y: 167e3,  Wpl_y: 195e3,  Wel_z: 167e3,  Wpl_z: 195e3,  It: 19.6e6,  Iw: 0, iy: 59.0, iz: 59.0 },
  { id: 'shs-150-150-10',  name: '150×150×10 SHS',  type: 'SHS', h: 150, b: 150, tw: 10.0, tf: 10.0, r: 15,   A: 5470,  Iy: 18.0e6,  Iz: 18.0e6,  Wel_y: 240e3,  Wpl_y: 290e3,  Wel_z: 240e3,  Wpl_z: 290e3,  It: 28.9e6,  Iw: 0, iy: 57.4, iz: 57.4 },
  { id: 'shs-200-200-10',  name: '200×200×10 SHS',  type: 'SHS', h: 200, b: 200, tw: 10.0, tf: 10.0, r: 15,   A: 7470,  Iy: 45.4e6,  Iz: 45.4e6,  Wel_y: 454e3,  Wpl_y: 539e3,  Wel_z: 454e3,  Wpl_z: 539e3,  It: 72.5e6,  Iw: 0, iy: 78.0, iz: 78.0 },
  { id: 'shs-250-250-12.5',name: '250×250×12.5 SHS',type: 'SHS', h: 250, b: 250, tw: 12.5, tf: 12.5, r: 18.75,A: 11700, Iy: 110e6,   Iz: 110e6,   Wel_y: 884e3,  Wpl_y: 1050e3, Wel_z: 884e3,  Wpl_z: 1050e3, It: 177e6,   Iw: 0, iy: 97.1, iz: 97.1 },
];

// ═══════════════════════════════════════════════════════════════
// RECTANGULAR HOLLOW SECTIONS (RHS) — EN 10219
// ═══════════════════════════════════════════════════════════════
export const RHS_SECTIONS: SteelSection[] = [
  { id: 'rhs-100-50-4',    name: '100×50×4 RHS',    type: 'RHS', h: 100, b: 50,  tw: 4.0,  tf: 4.0,  r: 6.0,  A: 1110, Iy: 1.27e6,  Iz: 0.413e6, Wel_y: 25.4e3, Wpl_y: 32.2e3, Wel_z: 16.5e3, Wpl_z: 19.0e3, It: 1.02e6,  Iw: 0, iy: 33.8, iz: 19.3 },
  { id: 'rhs-120-60-5',    name: '120×60×5 RHS',    type: 'RHS', h: 120, b: 60,  tw: 5.0,  tf: 5.0,  r: 7.5,  A: 1670, Iy: 2.96e6,  Iz: 0.974e6, Wel_y: 49.3e3, Wpl_y: 62.3e3, Wel_z: 32.5e3, Wpl_z: 37.7e3, It: 2.41e6,  Iw: 0, iy: 42.1, iz: 24.2 },
  { id: 'rhs-150-100-5',   name: '150×100×5 RHS',   type: 'RHS', h: 150, b: 100, tw: 5.0,  tf: 5.0,  r: 7.5,  A: 2370, Iy: 7.37e6,  Iz: 3.96e6,  Wel_y: 98.3e3, Wpl_y: 118e3,  Wel_z: 79.2e3, Wpl_z: 91.5e3, It: 8.44e6,  Iw: 0, iy: 55.7, iz: 40.8 },
  { id: 'rhs-200-100-6.3', name: '200×100×6.3 RHS', type: 'RHS', h: 200, b: 100, tw: 6.3,  tf: 6.3,  r: 9.5,  A: 3590, Iy: 18.1e6,  Iz: 6.20e6,  Wel_y: 181e3,  Wpl_y: 222e3,  Wel_z: 124e3,  Wpl_z: 143e3,  It: 15.5e6,  Iw: 0, iy: 71.0, iz: 41.6 },
  { id: 'rhs-250-150-8',   name: '250×150×8 RHS',   type: 'RHS', h: 250, b: 150, tw: 8.0,  tf: 8.0,  r: 12,   A: 6080, Iy: 47.7e6,  Iz: 21.4e6,  Wel_y: 382e3,  Wpl_y: 464e3,  Wel_z: 285e3,  Wpl_z: 333e3,  It: 47.5e6,  Iw: 0, iy: 88.6, iz: 59.3 },
  { id: 'rhs-300-200-10',  name: '300×200×10 RHS',  type: 'RHS', h: 300, b: 200, tw: 10.0, tf: 10.0, r: 15,   A: 9470, Iy: 113e6,   Iz: 60.6e6,  Wel_y: 754e3,  Wpl_y: 901e3,  Wel_z: 606e3,  Wpl_z: 700e3,  It: 121e6,   Iw: 0, iy: 109.0,iz: 80.0 },
];

// ═══════════════════════════════════════════════════════════════
// CIRCULAR HOLLOW SECTIONS (CHS) — EN 10219
// ═══════════════════════════════════════════════════════════════
export const CHS_SECTIONS: SteelSection[] = [
  { id: 'chs-48.3-3.2',   name: '48.3×3.2 CHS',  type: 'CHS', h: 48.3,  b: 48.3,  tw: 3.2,  tf: 3.2,  r: 0, A: 453,  Iy: 0.119e6,  Iz: 0.119e6,  Wel_y: 4.93e3,  Wpl_y: 6.69e3,  Wel_z: 4.93e3,  Wpl_z: 6.69e3,  It: 0.239e6, Iw: 0, iy: 16.2,  iz: 16.2 },
  { id: 'chs-60.3-4.0',   name: '60.3×4.0 CHS',  type: 'CHS', h: 60.3,  b: 60.3,  tw: 4.0,  tf: 4.0,  r: 0, A: 707,  Iy: 0.286e6,  Iz: 0.286e6,  Wel_y: 9.48e3,  Wpl_y: 13.1e3,  Wel_z: 9.48e3,  Wpl_z: 13.1e3,  It: 0.572e6, Iw: 0, iy: 20.1,  iz: 20.1 },
  { id: 'chs-88.9-4.0',   name: '88.9×4.0 CHS',  type: 'CHS', h: 88.9,  b: 88.9,  tw: 4.0,  tf: 4.0,  r: 0, A: 1070, Iy: 0.957e6,  Iz: 0.957e6,  Wel_y: 21.5e3,  Wpl_y: 28.9e3,  Wel_z: 21.5e3,  Wpl_z: 28.9e3,  It: 1.91e6,  Iw: 0, iy: 29.9,  iz: 29.9 },
  { id: 'chs-114.3-6.3',  name: '114.3×6.3 CHS', type: 'CHS', h: 114.3, b: 114.3, tw: 6.3,  tf: 6.3,  r: 0, A: 2140, Iy: 3.23e6,   Iz: 3.23e6,   Wel_y: 56.6e3,  Wpl_y: 75.3e3,  Wel_z: 56.6e3,  Wpl_z: 75.3e3,  It: 6.46e6,  Iw: 0, iy: 38.9,  iz: 38.9 },
  { id: 'chs-168.3-8.0',  name: '168.3×8.0 CHS', type: 'CHS', h: 168.3, b: 168.3, tw: 8.0,  tf: 8.0,  r: 0, A: 4030, Iy: 13.0e6,   Iz: 13.0e6,   Wel_y: 154e3,   Wpl_y: 206e3,   Wel_z: 154e3,   Wpl_z: 206e3,   It: 26.0e6,  Iw: 0, iy: 56.8,  iz: 56.8 },
  { id: 'chs-219.1-10',   name: '219.1×10 CHS',  type: 'CHS', h: 219.1, b: 219.1, tw: 10.0, tf: 10.0, r: 0, A: 6570, Iy: 36.0e6,   Iz: 36.0e6,   Wel_y: 329e3,   Wpl_y: 438e3,   Wel_z: 329e3,   Wpl_z: 438e3,   It: 72.0e6,  Iw: 0, iy: 74.1,  iz: 74.1 },
  { id: 'chs-273-12.5',   name: '273×12.5 CHS',  type: 'CHS', h: 273.0, b: 273.0, tw: 12.5, tf: 12.5, r: 0, A: 10200,Iy: 88.7e6,   Iz: 88.7e6,   Wel_y: 650e3,   Wpl_y: 866e3,   Wel_z: 650e3,   Wpl_z: 866e3,   It: 178e6,   Iw: 0, iy: 93.2,  iz: 93.2 },
  { id: 'chs-323.9-12.5', name: '323.9×12.5 CHS',type: 'CHS', h: 323.9, b: 323.9, tw: 12.5, tf: 12.5, r: 0, A: 12200,Iy: 150e6,    Iz: 150e6,    Wel_y: 928e3,   Wpl_y: 1230e3,  Wel_z: 928e3,   Wpl_z: 1230e3,  It: 301e6,   Iw: 0, iy: 111.0, iz: 111.0 },
];

// ═══════════════════════════════════════════════════════════════
// EQUAL & UNEQUAL ANGLES (L)
// Note: for unequal angles, b is the shorter leg, h is the longer leg.
// ═══════════════════════════════════════════════════════════════
export const L_SECTIONS: SteelSection[] = [
  { id: 'l-50-50-5',     name: 'L 50×50×5',     type: 'L', h: 50,  b: 50,  tw: 5.0,  tf: 5.0,  r: 7,  A: 480,  Iy: 0.110e6, Iz: 0.110e6, Wel_y: 3.05e3, Wpl_y: 5.48e3, Wel_z: 3.05e3, Wpl_z: 5.48e3, It: 0.040e6,  Iw: 0, iy: 15.1, iz: 15.1 },
  { id: 'l-60-60-6',     name: 'L 60×60×6',     type: 'L', h: 60,  b: 60,  tw: 6.0,  tf: 6.0,  r: 8,  A: 691,  Iy: 0.228e6, Iz: 0.228e6, Wel_y: 5.29e3, Wpl_y: 9.46e3, Wel_z: 5.29e3, Wpl_z: 9.46e3, It: 0.083e6,  Iw: 0, iy: 18.2, iz: 18.2 },
  { id: 'l-75-75-8',     name: 'L 75×75×8',     type: 'L', h: 75,  b: 75,  tw: 8.0,  tf: 8.0,  r: 9,  A: 1150, Iy: 0.595e6, Iz: 0.595e6, Wel_y: 11.0e3, Wpl_y: 19.8e3, Wel_z: 11.0e3, Wpl_z: 19.8e3, It: 0.246e6,  Iw: 0, iy: 22.7, iz: 22.7 },
  { id: 'l-100-100-10',  name: 'L 100×100×10',  type: 'L', h: 100, b: 100, tw: 10.0, tf: 10.0, r: 12, A: 1920, Iy: 1.77e6,  Iz: 1.77e6,  Wel_y: 24.6e3, Wpl_y: 44.0e3, Wel_z: 24.6e3, Wpl_z: 44.0e3, It: 0.640e6,  Iw: 0, iy: 30.4, iz: 30.4 },
  { id: 'l-150-150-15',  name: 'L 150×150×15',  type: 'L', h: 150, b: 150, tw: 15.0, tf: 15.0, r: 16, A: 4300, Iy: 8.97e6,  Iz: 8.97e6,  Wel_y: 83.5e3, Wpl_y: 149e3,  Wel_z: 83.5e3, Wpl_z: 149e3,  It: 3.23e6,   Iw: 0, iy: 45.7, iz: 45.7 },
  // Unequal angles
  { id: 'l-100-75-10',   name: 'L 100×75×10',   type: 'L', h: 100, b: 75,  tw: 10.0, tf: 10.0, r: 10, A: 1660, Iy: 1.62e6,  Iz: 0.792e6, Wel_y: 23.7e3, Wpl_y: 43.2e3, Wel_z: 14.5e3, Wpl_z: 26.5e3, It: 0.555e6,  Iw: 0, iy: 31.2, iz: 21.8 },
  { id: 'l-125-75-10',   name: 'L 125×75×10',   type: 'L', h: 125, b: 75,  tw: 10.0, tf: 10.0, r: 10, A: 1920, Iy: 3.02e6,  Iz: 0.853e6, Wel_y: 35.7e3, Wpl_y: 64.6e3, Wel_z: 14.9e3, Wpl_z: 27.5e3, It: 0.640e6,  Iw: 0, iy: 39.6, iz: 21.1 },
];

// ═══════════════════════════════════════════════════════════════
// PARALLEL-FLANGE CHANNELS (PFC / UPE)
// ═══════════════════════════════════════════════════════════════
export const C_SECTIONS: SteelSection[] = [
  { id: 'pfc-100-50-10', name: 'PFC 100×50×10', type: 'C', h: 100, b: 50,  tw: 5.0,  tf: 8.5,  r: 9,  A: 1290, Iy: 1.92e6,  Iz: 0.327e6, Wel_y: 38.3e3, Wpl_y: 47.8e3, Wel_z: 10.8e3, Wpl_z: 21.6e3, It: 27.0e3, Iw: 0.46e9, iy: 38.6, iz: 15.9 },
  { id: 'pfc-150-75-18', name: 'PFC 150×75×18', type: 'C', h: 150, b: 75,  tw: 5.5,  tf: 10,   r: 12, A: 2300, Iy: 8.61e6,  Iz: 1.31e6,  Wel_y: 115e3,  Wpl_y: 140e3,  Wel_z: 26.6e3, Wpl_z: 51.4e3, It: 76.2e3, Iw: 4.36e9, iy: 61.2, iz: 23.9 },
  { id: 'pfc-200-90-30', name: 'PFC 200×90×30', type: 'C', h: 200, b: 90,  tw: 7.0,  tf: 14,   r: 12, A: 3790, Iy: 23.4e6,  Iz: 3.15e6,  Wel_y: 234e3,  Wpl_y: 282e3,  Wel_z: 47.7e3, Wpl_z: 91.4e3, It: 268e3,  Iw: 22.6e9, iy: 78.6, iz: 28.8 },
  { id: 'pfc-260-90-35', name: 'PFC 260×90×35', type: 'C', h: 260, b: 90,  tw: 8.0,  tf: 14,   r: 12, A: 4480, Iy: 47.0e6,  Iz: 3.49e6,  Wel_y: 362e3,  Wpl_y: 442e3,  Wel_z: 51.0e3, Wpl_z: 98.6e3, It: 326e3,  Iw: 50.5e9, iy: 103.0,iz: 27.9 },
  { id: 'pfc-300-100-46',name: 'PFC 300×100×46',type: 'C', h: 300, b: 100, tw: 9.0,  tf: 16.5, r: 15, A: 5840, Iy: 78.0e6,  Iz: 5.81e6,  Wel_y: 520e3,  Wpl_y: 632e3,  Wel_z: 75.1e3, Wpl_z: 144e3,  It: 638e3,  Iw: 109e9,  iy: 116.0,iz: 31.5 },
];

// ═══════════════════════════════════════════════════════════════
// TEE SECTIONS (cut from UB)
// ═══════════════════════════════════════════════════════════════
export const T_SECTIONS: SteelSection[] = [
  { id: 't-102-127-13',  name: 'T 102×127×13',  type: 'T', h: 63.5,  b: 76.0,  tw: 4.0, tf: 7.6, r: 7.6, A: 825,  Iy: 0.337e6, Iz: 0.278e6, Wel_y: 7.10e3, Wpl_y: 13.3e3, Wel_z: 7.32e3, Wpl_z: 11.4e3, It: 12.5e3, Iw: 0, iy: 20.2, iz: 18.4 },
  { id: 't-165-152-30',  name: 'T 165×152×30',  type: 'T', h: 78.8,  b: 152.9, tw: 6.5, tf: 9.4, r: 7.6, A: 1920, Iy: 1.66e6,  Iz: 2.81e6,  Wel_y: 22.5e3, Wpl_y: 42.3e3, Wel_z: 36.7e3, Wpl_z: 56.0e3, It: 51.0e3, Iw: 0, iy: 29.4, iz: 38.3 },
];

// ═══════════════════════════════════════════════════════════════
// COMBINED EXPORTS & TYPE LOOKUP
// ═══════════════════════════════════════════════════════════════
export const ALL_SECTIONS: SteelSection[] = [
  ...UB_SECTIONS,
  ...UC_SECTIONS,
  ...SHS_SECTIONS,
  ...RHS_SECTIONS,
  ...CHS_SECTIONS,
  ...L_SECTIONS,
  ...C_SECTIONS,
  ...T_SECTIONS,
];

export const SECTIONS_BY_TYPE: Record<SectionType, SteelSection[]> = {
  UB:  UB_SECTIONS,
  UC:  UC_SECTIONS,
  UBP: [],
  RHS: RHS_SECTIONS,
  SHS: SHS_SECTIONS,
  CHS: CHS_SECTIONS,
  L:   L_SECTIONS,
  C:   C_SECTIONS,
  T:   T_SECTIONS,
};

export const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  UB:  'Universal Beam',
  UC:  'Universal Column',
  UBP: 'Universal Bearing Pile',
  RHS: 'Rectangular Hollow',
  SHS: 'Square Hollow',
  CHS: 'Circular Hollow',
  L:   'Angle (L)',
  C:   'Channel (PFC)',
  T:   'Tee Section',
};
