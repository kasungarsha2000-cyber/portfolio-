import type { ColumnInput } from './types';

const common = {
  member: 'column',
  na: 'sri-lanka',
  concrete: 'C30/37',
  fyk: 500,
  exposure: 'XC1',
  workingLife: 50,
  qualityControl: false,
  aggregate: 20,
  creep: { RH: 50, t0: 28 },
  qpRatio: 0.7,
  bars: { mode: 'auto' },
} as const;

/** 300 × 400 braced column, 3.5 m clear height, double curvature about z — the regression example and "Reset to example". */
const braced: ColumnInput = {
  ...common,
  b: 300,
  h: 400,
  l: 3500,
  restraint: { z: { mode: 'k', braced: true, k1: 0.6, k2: 0.6 }, y: { mode: 'k', braced: true, k1: 0.6, k2: 0.6 } },
  NEd: 1600,
  moments: { z: { top: 60, bottom: -30 }, y: { top: 0, bottom: 0 } },
};

/** 300 × 300 braced column, 6.0 m high, single curvature: second order effects govern. */
const slender: ColumnInput = {
  ...common,
  b: 300,
  h: 300,
  l: 6000,
  restraint: { z: { mode: 'k', braced: true, k1: 1, k2: 1 }, y: { mode: 'k', braced: true, k1: 1, k2: 1 } },
  NEd: 900,
  moments: { z: { top: 40, bottom: 40 }, y: { top: 0, bottom: 0 } },
};

/** 400 × 400 cantilever column (Figure 5.7 b), 4.0 m high. */
const unbraced: ColumnInput = {
  ...common,
  b: 400,
  h: 400,
  l: 4000,
  restraint: { z: { mode: 'figure', case: 'b' }, y: { mode: 'figure', case: 'b' } },
  NEd: 600,
  moments: { z: { top: 50, bottom: 0 }, y: { top: 0, bottom: 0 } },
};

/** 350 × 350 braced column with moments about both axes. */
const biaxial: ColumnInput = {
  ...common,
  b: 350,
  h: 350,
  l: 4500,
  restraint: { z: { mode: 'k', braced: true, k1: 0.8, k2: 0.8 }, y: { mode: 'k', braced: true, k1: 0.8, k2: 0.8 } },
  NEd: 1200,
  moments: { z: { top: 60, bottom: 30 }, y: { top: 45, bottom: 20 } },
};

/** The braced column again, from characteristic loads: the tool combines them (6.10) and adds the self-weight. */
const characteristic: ColumnInput = {
  ...braced,
  loading: {
    mode: 'characteristic', Gk: 800, Qk: 300, category: 'B', selfWeight: true, expression: '6.10',
    moments: { z: { gTop: 30, gBottom: -15, qTop: 12, qBottom: -6 }, y: { gTop: 0, gBottom: 0, qTop: 0, qBottom: 0 } },
  },
};

export const COLUMN_EXAMPLES = { braced, slender, unbraced, biaxial, characteristic };
