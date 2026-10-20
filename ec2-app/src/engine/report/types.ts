// The one report model: every engine function returns its value plus the Steps that explain it.
// The calc sheet, results summary, drawings and PDF all render from these types.

export type DocId = 'EN1990' | 'EN1991-1-1' | 'EN1992-1-1' | 'NA-SL-EN1992-1-1' | 'BS8110-1';

export interface Ref {
  doc: DocId;
  clause: string;
  expression?: string;
  table?: string;
  figure?: string;
}

export type Status = 'pass' | 'fail' | 'warn' | 'info';

/** A displayed quantity. `symbol` is TeX; `value` is in `unit`. */
export interface Quantity {
  symbol: string;
  value: number;
  unit: string;
  digits: number;
}

/**
 * One piece of working, written as an exam answer: the formula, the numbers put in, the value it comes to.
 * Each relation (=, ≤, >, …) goes on its own line when shown; a relation inside brackets is a condition.
 */
export interface Working {
  latexSymbolic?: string;
  latexSubstituted?: string;
  result?: Quantity;
}

export interface Step extends Working {
  id: string;
  title: string;
  refs: Ref[];
  /** worked out before the step's own equation: each term of a max/min, a limit, an intermediate value */
  parts?: Working[];
  /** a check shown after the step's own equation, e.g. V_Ed ≤ V_Rd,c */
  compare?: Working;
  status?: Status;
  /** a Nationally Determined Parameter used by this step; `verified` = checked against the source page */
  ndp?: { symbol: string; value: string; source: string; verified?: boolean; ref?: Ref };
  note?: string;
}

export interface StepGroup {
  id: string;
  title: string;
  steps: Step[];
  /** where on the diagrams this group's design value comes from (x along the member in mm, or a panel edge) */
  focus?: { x?: number; edge?: 'left' | 'right' | 'bottom' | 'top'; value: number; unit: string };
  /** the numbers for the stress-block sketch of a bending group (EN 1992-1-1 Figure 3.5) */
  block?: StressBlock;
  /** the numbers for the cracked-section sketch of the cracking group */
  cracked?: CrackedSection;
}

/** Section, strains, stresses and forces at the ultimate moment. Lengths in mm, stresses in MPa, strains in ‰, forces in kN/m. */
export interface StressBlock {
  /** the tension face */
  face: 'bottom' | 'top';
  h: number;
  d: number;
  x: number;
  /** depth of the stress block, λx */
  s: number;
  z: number;
  etaFcd: number;
  fyd: number;
  As: number;
  epsCu: number;
  epsS: number;
  /** F_c = F_s */
  F: number;
  /** design moment, kNm/m */
  M: number;
  /** beams: a flange on the compression side (b = b_eff, depth h_f, web b_w) */
  flange?: { b: number; hf: number; bw: number };
  /** beams: the web width when there is no compression flange */
  bw?: number;
  /** beams, doubly reinforced: compression steel area, depth and stress */
  comp?: { As2: number; d2: number; fsc: number };
}

/** Elastic cracked section under the quasi-permanent moment. Lengths in mm, stress in MPa, moment in kNm/m. */
export interface CrackedSection {
  face: 'bottom' | 'top';
  name: string;
  h: number;
  d: number;
  x: number;
  sigmaS: number;
  As: number;
  M: number;
  /** beams: the web width (the section is a whole member, not a 1 m strip) */
  bw?: number;
  /** beams: a compression flange (b_eff, h_f) */
  flange?: { b: number; hf: number };
}

export interface Check {
  id: string;
  title: string;
  demand: Quantity;
  capacity: Quantity;
  utilisation: number;
  status: 'pass' | 'fail';
  refs: Ref[];
}

export interface Calc<T> {
  value: T;
  steps: Step[];
}
