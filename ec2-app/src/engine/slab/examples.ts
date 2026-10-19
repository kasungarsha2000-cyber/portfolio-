import type { OneWaySlabInput, TwoWaySlabInput } from './types';

const common = {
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
  bars: { mode: 'auto' },
} as const;

/** 175 mm simply supported slab, 3.8 m clear span — the regression example and "Reset to example". */
const singleSpan: OneWaySlabInput = {
  ...common,
  kind: 'single',
  h: 175,
  clearSpans: [3800],
  supportWidths: [200, 200],
  ends: { left: 'pin', right: 'pin' },
  endFixityNotModelled: false,
  slabWidth: 10000,
  loads: { superimposedG: 1.5, category: 'A', qk: 2.0, partitions: 0, wk: null },
};

const continuous: OneWaySlabInput = {
  ...singleSpan,
  kind: 'continuous',
  clearSpans: [3800, 3800, 3800],
  supportWidths: [200, 200, 200, 200],
};

const cantilever: OneWaySlabInput = {
  ...singleSpan,
  kind: 'cantilever',
  h: 200,
  clearSpans: [1500],
  supportWidths: [200, 0],
  ends: { left: 'fixed', right: 'free' },
  loads: { superimposedG: 1.0, category: 'A', qk: 2.0, partitions: 0, wk: null },
};

const canopy: OneWaySlabInput = {
  ...cantilever,
  h: 150,
  clearSpans: [1200],
  exposure: 'XC3',
  loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: -3.0 },
};

const twoWay: TwoWaySlabInput = {
  ...common,
  h: 200,
  lxClear: 3800,
  lyClear: 5800,
  supportWidth: 200,
  edges: { left: 'simple', right: 'simple', bottom: 'simple', top: 'simple' },
  loads: { superimposedG: 1.5, category: 'A', qk: 2.0, partitions: 0, wk: null },
};

export const EXAMPLES = { singleSpan, continuous, cantilever, canopy };
export const TWO_WAY_EXAMPLE = twoWay;
