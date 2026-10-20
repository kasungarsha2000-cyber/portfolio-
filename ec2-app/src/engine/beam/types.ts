// Input and result of the beam module. Units: mm, N, MPa inside; loads entered per metre run (kN/m = N/mm).
import type { SlOption, Envelope } from '../analysis/arrangements';
import type { EndSupport } from '../analysis/beam';
import type { ImposedCategory } from '../ndp/types';
import type { Check, DocId, StepGroup } from '../report/types';
import type { SlabCommonInput } from '../slab/types';

export type BeamShape = 'rect' | 'T' | 'L';

export interface BeamSectionInput {
  shape: BeamShape;
  /** web width b_w, mm */
  bw: number;
  /** overall depth h, mm */
  h: number;
  /** flange thickness h_f, mm (T and L only) */
  hf: number;
  /** b_i: half the clear distance to the next web, on each flange side, mm (T: both sides; L: one side) */
  b1: number;
}

export type BeamBarsInput =
  | { mode: 'auto' }
  | {
      mode: 'manual';
      bottom: { n: number; dia: number };
      top: { n: number; dia: number };
      link: { dia: number; legs: number; spacing: number };
    };

export interface BeamInput extends Omit<SlabCommonInput, 'h' | 'loads' | 'bars'> {
  member: 'beam';
  kind: 'single' | 'continuous' | 'cantilever';
  section: BeamSectionInput;
  /** clear spans between support faces, mm */
  clearSpans: number[];
  /** support widths t, mm (n + 1 values; 0 at a free end) */
  supportWidths: number[];
  ends: { left: EndSupport; right: EndSupport };
  /** pinned ends cast with their supports: top steel for partial fixity (9.2.1.2(1)) */
  endFixityNotModelled: boolean;
  slOption?: SlOption;
  delta?: number;
  loads: {
    /** superimposed permanent load, kN/m (the self-weight is added) */
    superimposedG: number;
    category: ImposedCategory;
    /** imposed load, kN/m */
    qk: number;
    /** wind, kN/m (+ down, − uplift); null = none */
    wk: number | null;
  };
  bars: BeamBarsInput;
}

export interface BeamSectionGeometry {
  shape: BeamShape;
  bw: number;
  h: number;
  hf: number;
  /** effective flange width used for this section (b_w where the flange is not in compression) */
  beff: number;
}

export interface BeamSectionDesign {
  name: string;
  /** the tension face */
  face: 'bottom' | 'top';
  /** design moment magnitude, Nmm */
  MEd: number;
  d: number;
  bars: { n: number; dia: number; layers: 1 | 2; perLayer: number };
  /** compression bars used in the resistance (doubly reinforced), or the hanger bars */
  comp: { n: number; dia: number; d2: number; used: boolean };
  AsReq: number;
  As2Req: number;
  AsProv: number;
  section: BeamSectionGeometry;
}

export interface BeamTopLayout {
  atSupport: number;
  n: number;
  dia: number;
  layers: 1 | 2;
  /** bar length past each face of the support, mm */
  lengthLeft: number;
  lengthRight: number;
}

export interface BeamLayout {
  /** effective spans, mm */
  spans: number[];
  supportWidths: number[];
  section: BeamSectionGeometry;
  cnom: number;
  /** links per span */
  links: { dia: number; legs: number; spacing: number }[];
  bottom: { n: number; dia: number; layers: 1 | 2; perLayer: number };
  top: BeamTopLayout[];
  /** top bars over the full length: hangers, or the design top steel for load reversal */
  topFull: { n: number; dia: number; reversal: boolean };
}

export interface BeamResult {
  kind: 'beam';
  input: BeamInput;
  profileLabel: string;
  status: 'pass' | 'fail';
  message?: string;
  groups: StepGroup[];
  checks: Check[];
  sections: BeamSectionDesign[];
  envelope?: Envelope;
  layout: BeamLayout;
  docs: DocId[];
  warnings: string[];
}
