import type { FootingInput } from './types';

const common = {
  member: 'footing',
  na: 'sri-lanka',
  concrete: 'C30/37',
  fyk: 500,
  exposure: 'XC2',
  workingLife: 50,
  qualityControl: false,
  aggregate: 20,
  creep: { RH: 80, t0: 28 },
  cast: 'blinding',
  soil: { cover: 500, gamma: 18 },
  bars: { mode: 'auto' },
} as const;

/** 2.2 m square pad under a 400 mm column, concentric load — the regression example and "Reset to example". */
const pad: FootingInput = {
  ...common,
  kind: 'pad', L: 2200, B: 2200, h: 500, column: { cx: 400, cy: 400 }, sigmaRd: 300,
  loads: { Gk: 900, Qk: 400, category: 'B', expression: '6.10', moments: { gx: 0, qx: 0, gy: 0, qy: 0 } },
};

/** 2.8 × 2.0 m pad with a moment about one axis. */
const padMoment: FootingInput = {
  ...common,
  kind: 'pad', L: 2800, B: 2000, h: 550, column: { cx: 400, cy: 300 }, sigmaRd: 300,
  loads: { Gk: 700, Qk: 300, category: 'B', expression: '6.10', moments: { gx: 60, qx: 30, gy: 0, qy: 0 } },
};

/** 1.2 m wide strip under a 230 mm wall, per metre run. */
const strip: FootingInput = {
  ...common,
  kind: 'strip', L: 1000, B: 1200, h: 400, column: { cx: 230, cy: 0 }, sigmaRd: 250,
  loads: { Gk: 150, Qk: 60, category: 'A', expression: '6.10', moments: { gx: 0, qx: 0, gy: 0, qy: 0 } },
};

export const FOOTING_EXAMPLES = { pad, padMoment, strip };
