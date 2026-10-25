// Input and result of the footing module. Units: mm, N, MPa inside; loads entered in kN and kNm (strip: per metre),
// pressures shown in kPa (kN/m²). x runs along L, y along B; M_x makes the pressure vary along L (about the y axis).
import type { ImposedCategory } from '../ndp/types';
import type { Check, DocId, StepGroup } from '../report/types';
import type { SlabCommonInput } from '../slab/types';

export type FootingKind = 'pad' | 'strip';

export type FootingBarsInput = { mode: 'auto' } | { mode: 'manual'; diaX: number; sX: number; diaY: number; sY: number };

export interface FootingInput
  extends Pick<SlabCommonInput, 'na' | 'customNa' | 'concrete' | 'fyk' | 'exposure' | 'workingLife' | 'qualityControl' | 'fireCover' | 'aggregate' | 'creep'> {
  member: 'footing';
  kind: FootingKind;
  /** plan length along x and width along y, depth, mm (strip: B is the width across the wall, L is not used) */
  L: number;
  B: number;
  h: number;
  /** column c_x × c_y, mm (strip: c_x is the wall thickness) */
  column: { cx: number; cy: number };
  /** cast on blinding (c_nom ≥ k1) or directly against soil (c_nom ≥ k2), 4.4.1.3(4) */
  cast: 'blinding' | 'soil';
  /** backfill over the base: depth (mm) and unit weight (kN/m³) */
  soil: { cover: number; gamma: number };
  /** design bearing resistance from the student's EN 1997 design, kPa */
  sigmaRd: number;
  /** characteristic loads from the column (kN, kNm) or the wall (kN/m, kNm/m) */
  loads: {
    Gk: number;
    Qk: number;
    category: ImposedCategory;
    expression: '6.10' | '6.10ab';
    /** moments from G and Q: x makes the pressure vary along L (for a strip, across B), y along B */
    moments: { gx: number; qx: number; gy: number; qy: number };
  };
  bars: FootingBarsInput;
}

export interface FootingBarLayer { dia: number; spacing: number; d: number; n: number; AsProv: number }

export interface FootingLayout {
  kind: FootingKind;
  L: number;
  B: number;
  h: number;
  cx: number;
  cy: number;
  cnom: number;
  /** bars spanning along L (bottom layer) and along B (second layer); a strip's main bars span across B */
  x: FootingBarLayer;
  y: FootingBarLayer;
}

export interface FootingResult {
  kind: 'footing';
  input: FootingInput;
  profileLabel: string;
  status: 'pass' | 'fail';
  message?: string;
  groups: StepGroup[];
  checks: Check[];
  /** ULS actions: column load N (kN) and moments (kNm), the total with base and soil (kN), the combination used */
  actions: { NEd: number; Mx: number; My: number; Ntot: number; combination: '6.10' | '6.10a' | '6.10b' };
  /** ground pressure, kPa, and eccentricities, mm */
  pressure: { sigmaMax: number; sigmaMin: number; ex: number; ey: number };
  /** governing punching perimeter (pad): distance a from the column face and its length u, mm */
  punching: { a: number; u: number } | null;
  layout: FootingLayout;
  docs: DocId[];
  warnings: string[];
}
