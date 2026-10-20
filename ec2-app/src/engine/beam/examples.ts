import type { BeamInput } from './types';

const common = {
  member: 'beam',
  na: 'sri-lanka',
  concrete: 'C30/37',
  fyk: 500,
  exposure: 'XC1',
  workingLife: 50,
  qualityControl: false,
  aggregate: 20,
  expression: '6.10',
  brittlePartitions: false,
  creep: { RH: 50, t0: 28 },
  endFixityNotModelled: false,
  bars: { mode: 'auto' },
} as const;

/** 300 × 500 simply supported beam, 6.0 m clear span — the regression example and "Reset to example". */
const single: BeamInput = {
  ...common,
  kind: 'single',
  section: { shape: 'rect', bw: 300, h: 500, hf: 150, b1: 0 },
  clearSpans: [6000],
  supportWidths: [300, 300],
  ends: { left: 'pin', right: 'pin' },
  loads: { superimposedG: 15, category: 'B', qk: 12, wk: null },
};

/** T-beam continuous over three 7.0 m spans, cast with a 150 mm slab (webs 3.0 m apart). */
const continuous: BeamInput = {
  ...single,
  kind: 'continuous',
  section: { shape: 'T', bw: 300, h: 550, hf: 150, b1: 1350 },
  clearSpans: [7000, 7000, 7000],
  supportWidths: [300, 300, 300, 300],
};

const cantilever: BeamInput = {
  ...single,
  kind: 'cantilever',
  clearSpans: [2500],
  supportWidths: [300, 0],
  ends: { left: 'fixed', right: 'free' },
};

export const BEAM_EXAMPLES = { single, continuous, cantilever };
