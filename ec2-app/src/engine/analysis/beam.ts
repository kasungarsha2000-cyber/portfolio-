// Continuous beam / 1 m slab strip: direct stiffness method, one Euler–Bernoulli element per span,
// uniform EI (moments and shears of a uniform-EI continuous beam do not depend on EI).
import { InputError } from '../errors';
import { solveDense } from './linalg';

export type EndSupport = 'pin' | 'fixed' | 'free';

export interface BeamModel {
  /** effective spans, mm */
  spans: number[];
  ends: { left: EndSupport; right: EndSupport };
  /** UDL per span, N/mm (= kN/m on a 1 m strip), positive downward */
  loads: number[];
  stationsPerSpan?: number;
}

export interface BeamResult {
  /** global positions, mm (support positions appear twice: end of one span, start of the next) */
  x: number[];
  /** bending moment, Nmm, sagging positive */
  M: number[];
  /** shear force, N (left-end reaction positive) */
  V: number[];
  /** support reactions, N, upward positive (0 at a free end) */
  reactions: number[];
  supportX: number[];
}

export function analyseBeam(m: BeamModel): BeamResult {
  const n = m.spans.length;
  const st = m.stationsPerSpan ?? 40;
  const nodes = n + 1;
  const ndof = 2 * nodes; // [v, θ] per node, v up, θ anticlockwise
  const K = Array.from({ length: ndof }, () => new Array<number>(ndof).fill(0));
  const F = new Array<number>(ndof).fill(0);

  const ke = (L: number) => [
    [12 / L ** 3, 6 / L ** 2, -12 / L ** 3, 6 / L ** 2],
    [6 / L ** 2, 4 / L, -6 / L ** 2, 2 / L],
    [-12 / L ** 3, -6 / L ** 2, 12 / L ** 3, -6 / L ** 2],
    [6 / L ** 2, 2 / L, -6 / L ** 2, 4 / L],
  ];
  // forces a fixed-ended span needs to hold a downward UDL w (up / anticlockwise positive)
  const fixedEnd = (w: number, L: number) => [(w * L) / 2, (w * L * L) / 12, (w * L) / 2, (-w * L * L) / 12];

  for (let e = 0; e < n; e++) {
    const L = m.spans[e];
    const k = ke(L);
    const dofs = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3];
    const fe = fixedEnd(m.loads[e], L);
    for (let i = 0; i < 4; i++) {
      F[dofs[i]] -= fe[i];
      for (let j = 0; j < 4; j++) K[dofs[i]][dofs[j]] += k[i][j];
    }
  }

  const restrained = new Set<number>();
  for (let i = 1; i < nodes - 1; i++) restrained.add(2 * i);
  const fix = (node: number, s: EndSupport) => {
    if (s === 'pin') restrained.add(2 * node);
    if (s === 'fixed') { restrained.add(2 * node); restrained.add(2 * node + 1); }
  };
  fix(0, m.ends.left);
  fix(nodes - 1, m.ends.right);

  const free = [...Array(ndof).keys()].filter((d) => !restrained.has(d));
  const d = new Array<number>(ndof).fill(0);
  if (free.length) {
    const sol = solveDense(free.map((i) => free.map((j) => K[i][j])), free.map((i) => F[i]));
    if (!sol) throw new InputError('The support arrangement is unstable (a mechanism) — add or fix a support.');
    free.forEach((dof, i) => (d[dof] = sol[i]));
  }

  const x: number[] = [];
  const M: number[] = [];
  const V: number[] = [];
  const reactions = new Array<number>(nodes).fill(0);
  const supportX = [0];
  let x0 = 0;
  for (let e = 0; e < n; e++) {
    const L = m.spans[e];
    const w = m.loads[e];
    const k = ke(L);
    const de = [d[2 * e], d[2 * e + 1], d[2 * e + 2], d[2 * e + 3]];
    const fe = fixedEnd(w, L);
    const f = k.map((row, i) => row.reduce((s, kij, j) => s + kij * de[j], 0) + fe[i]);
    reactions[e] += f[0];
    reactions[e + 1] += f[2];
    for (let s = 0; s <= st; s++) {
      const xi = (L * s) / st;
      x.push(x0 + xi);
      V.push(f[0] - w * xi);
      M.push(-f[1] + f[0] * xi - (w * xi * xi) / 2);
    }
    x0 += L;
    supportX.push(x0);
  }
  if (m.ends.left === 'free') reactions[0] = 0;
  if (m.ends.right === 'free') reactions[nodes - 1] = 0;
  return { x, M, V, reactions, supportX };
}
