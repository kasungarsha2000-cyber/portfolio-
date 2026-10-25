// Input and result of the column module. Units: mm, N, MPa inside; actions entered in kN and kNm.
// Axes follow EN 1992-1-1 Figure 5.8: h lies along y and b along z, so bending about z acts across the depth h
// and bending about y acts across the depth b.
import type { ImposedCategory } from '../ndp/types';
import type { Check, DocId, StepGroup } from '../report/types';
import type { SlabCommonInput } from '../slab/types';

export type ColumnAxis = 'z' | 'y';

/** Figure 5.7 cases: a) pinned–pinned, b) cantilever, c) pinned–fixed, d) fixed–fixed, e) fixed–fixed with sway */
export type Fig57 = 'a' | 'b' | 'c' | 'd' | 'e';

export type AxisRestraint =
  | { mode: 'k'; braced: boolean; k1: number; k2: number }
  | { mode: 'figure'; case: Fig57 };

/**
 * How the actions are given: as design values (N_Ed, end moments and the quasi-permanent share, from the student's own
 * combination), or as characteristic loads that the tool combines (EN 1990 6.10 or 6.10a/b) with the column's self-weight.
 */
export type ColumnLoading =
  | { mode: 'design' }
  | {
      mode: 'characteristic';
      /** permanent and imposed axial load from above, kN */
      Gk: number;
      Qk: number;
      category: ImposedCategory;
      /** add the column's own weight (25 kN/m³) to G_k */
      selfWeight: boolean;
      expression: '6.10' | '6.10ab';
      /** characteristic end moments from G and from Q, kNm, signed as the design moments */
      moments: Record<ColumnAxis, { gTop: number; gBottom: number; qTop: number; qBottom: number }>;
    };

/** The design actions the column is designed for (kN, kNm), however they were given. */
export interface ColumnActions {
  NEd: number;
  moments: Record<ColumnAxis, { top: number; bottom: number }>;
  /** M_0Eqp/M_0Ed for each direction (5.19) */
  qpRatio: Record<ColumnAxis, number>;
  combination: 'design' | '6.10' | '6.10a' | '6.10b';
  /** the column's self-weight included, kN (0 for design values) */
  Gsw: number;
}

export type ColumnBarsInput =
  | { mode: 'auto' }
  | { mode: 'manual'; dia: number; nb: number; nh: number; link: { dia: number; spacing: number } };

export interface ColumnInput
  extends Pick<SlabCommonInput, 'na' | 'customNa' | 'concrete' | 'fyk' | 'exposure' | 'workingLife' | 'qualityControl' | 'fireCover' | 'aggregate' | 'creep'> {
  member: 'column';
  /** section width b (along z), mm */
  b: number;
  /** section depth h (along y), mm */
  h: number;
  /** clear height between end restraints, mm */
  l: number;
  restraint: Record<ColumnAxis, AxisRestraint>;
  /** design axial force (compression), kN */
  NEd: number;
  /** first order end moments without imperfections, kNm; the same sign when they give tension on the same side */
  moments: Record<ColumnAxis, { top: number; bottom: number }>;
  /** M_0Eqp / M_0Ed, for the effective creep ratio (5.19) */
  qpRatio: number;
  /** characteristic loads instead of the design values above (absent: design values) */
  loading?: ColumnLoading;
  bars: ColumnBarsInput;
}

/** A longitudinal bar: position from the section centre (y along h, z along b), mm. */
export interface ColumnBar {
  y: number;
  z: number;
  /** held by a link corner or a tie (9.5.3(6)) */
  restrained: boolean;
}

/** The design in one direction. Forces in N, moments in Nmm, lengths in mm. */
export interface ColumnAxisDesign {
  axis: ColumnAxis;
  /** section depth in this direction (h for z, b for y) and the width across it */
  depth: number;
  width: number;
  braced: boolean;
  l0: number;
  i: number;
  lambda: number;
  lambdaLim: number;
  slender: boolean;
  ei: number;
  phiEf: number;
  M01: number;
  M02: number;
  M0e: number;
  M2: number;
  e2: number;
  e0: number;
  MEd: number;
  /** design moment with the imperfection left out (for the biaxial check, 5.8.9(2)) */
  MEdNoImp: number;
  MRd: number;
  d: number;
  Kr: number;
  Kphi: number;
  governs: 'M02' | 'M0e+M2' | 'M02+M2' | 'e0';
  /** total steel the arrangement needs for this direction (null: not reachable) */
  AsReq: number | null;
  /** N–M interaction curve, kN and kNm, compression positive */
  curve: { N: number; M: number }[];
}

export interface ColumnLayout {
  b: number;
  h: number;
  l: number;
  cnom: number;
  bars: { dia: number; nb: number; nh: number; n: number; AsProv: number; at: ColumnBar[] };
  /** links: spacing in the middle, the reduced spacing over endZone at the top and bottomZone at the bottom (the lap), the extra ties */
  link: { dia: number; spacing: number; spacingEnd: number; endZone: number; bottomZone: number; ties: number };
  /** compression lap length at the bottom, mm */
  lap: number;
}

export interface ColumnResult {
  kind: 'column';
  input: ColumnInput;
  profileLabel: string;
  status: 'pass' | 'fail';
  message?: string;
  groups: StepGroup[];
  checks: Check[];
  /** the design actions used, as entered or as combined from the characteristic loads */
  actions: ColumnActions;
  axes: Record<ColumnAxis, ColumnAxisDesign> | null;
  /** 5.39 when 5.38 is not met: exponent a, N_Ed/N_Rd, the left-hand side and the governing moments M_Edz, M_Edy (Nmm) */
  biaxial: { needed: boolean; a: number; nRatio: number; value: number; imperfectionIn: ColumnAxis; Mz: number; My: number } | null;
  layout: ColumnLayout;
  docs: DocId[];
  warnings: string[];
}
