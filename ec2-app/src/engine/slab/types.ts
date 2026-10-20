import type { SlOption, Envelope } from '../analysis/arrangements';
import type { EndSupport } from '../analysis/beam';
import type { PlateResult } from '../analysis/plate';
import type { ConcreteClass } from '../materials/concrete';
import type { CustomNa, Exposure, ImposedCategory, NaId } from '../ndp/types';
import type { Check, DocId, StepGroup } from '../report/types';

export type BarsInput =
  | { mode: 'auto' }
  | { mode: 'manual'; dia: number; spacing: number; topDia: number; topSpacing: number };

export interface SlabCommonInput {
  na: NaId;
  /** the student's own National Annex values, used when na is 'custom' */
  customNa?: CustomNa;
  /** overall depth, mm */
  h: number;
  concrete: ConcreteClass;
  fyk: number;
  exposure: Exposure;
  workingLife: 50 | 100;
  qualityControl: boolean;
  /** student-entered minimum nominal cover for fire, mm */
  fireCover?: number;
  /** maximum aggregate size, mm */
  aggregate: number;
  loads: {
    /** superimposed permanent load, kN/m² */
    superimposedG: number;
    category: ImposedCategory;
    /** imposed load, kN/m² */
    qk: number;
    partitions: 0 | 0.5 | 0.8 | 1.2;
    /** wind pressure, kN/m², + downward / − uplift; null = no wind */
    wk: number | null;
  };
  expression: '6.10' | '6.10ab';
  brittlePartitions: boolean;
  creep: { RH: number; t0: number };
  bars: BarsInput;
}

export interface OneWaySlabInput extends SlabCommonInput {
  kind: 'single' | 'continuous' | 'cantilever';
  /** clear spans between support faces, mm */
  clearSpans: number[];
  /** support widths t, mm (n + 1 values; 0 at a free end) */
  supportWidths: number[];
  ends: { left: EndSupport; right: EndSupport };
  /** pin ends cast monolithically with their supports (9.3.1.2(2)) */
  endFixityNotModelled: boolean;
  /** slab width across the span, mm (bay area for the Sri Lanka option (c)) */
  slabWidth: number;
  slOption?: SlOption;
  delta?: number;
}

export type PanelEdge = 'simple' | 'continuous' | 'free';

export interface TwoWaySlabInput extends SlabCommonInput {
  lxClear: number;
  lyClear: number;
  supportWidth: number;
  edges: Record<'left' | 'right' | 'bottom' | 'top', PanelEdge>;
}

export interface SectionDesign {
  name: string;
  face: 'bottom' | 'top';
  /** design moment magnitude, Nmm per m width */
  MEd: number;
  d: number;
  dia: number;
  spacing: number;
  AsReq: number;
  AsProv: number;
  secondary: { dia: number; spacing: number; AsProv: number };
  /** top steel designed only for the wind-uplift (load reversal) case */
  reversal?: boolean;
}

export interface TopBarLayout {
  atSupport: number;
  dia: number;
  spacing: number;
  lengthLeft: number;
  lengthRight: number;
}

export interface SlabResult {
  kind: 'one-way' | 'two-way';
  input: OneWaySlabInput | TwoWaySlabInput;
  profileLabel: string;
  status: 'pass' | 'fail';
  message?: string;
  groups: StepGroup[];
  checks: Check[];
  sections: SectionDesign[];
  envelope?: Envelope;
  plate?: PlateResult;
  layout: {
    spans: number[];
    supportWidths: number[];
    h: number;
    cnom: number;
    bottom: { dia: number; spacing: number };
    top: TopBarLayout[];
    /** one-way: full-length top layer for load reversal under wind uplift */
    topFull?: { dia: number; spacing: number };
    /** two-way panels only: effective spans, both bottom layers, top bars per continuous edge */
    twoWay?: {
      lx: number;
      ly: number;
      bottomY: { dia: number; spacing: number };
      edges: Record<'left' | 'right' | 'bottom' | 'top', PanelEdge>;
      topEdges: Partial<Record<'left' | 'right' | 'bottom' | 'top', { dia: number; spacing: number; length: number }>>;
      /** top mesh over the whole panel for load reversal under wind uplift */
      topMesh?: { x: { dia: number; spacing: number }; y: { dia: number; spacing: number } };
      /** corner bars (9.3.1.3): top and bottom, both directions, over `length` from each held corner */
      corners?: { dia: number; spacing: number; length: number; held: ['left' | 'right', 'bottom' | 'top'][] };
    };
  };
  docs: DocId[];
  warnings: string[];
}
