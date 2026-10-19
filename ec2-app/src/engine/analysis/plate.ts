// Linear elastic analysis of a rectangular plate (EC2 5.4) with Adini–Clough–Melosh 12-dof
// rectangular elements on a regular mesh. Nodal dofs: w, ∂w/∂x, ∂w/∂y (w positive in the load direction).
import { InputError } from '../errors';
import { solveDense } from './linalg';

export type PlateEdge = 'simple' | 'fixed' | 'free';

export interface PlateModel {
  lx: number;
  ly: number;
  /** flexural rigidity E h³ / (12 (1 − ν²)), consistent units (N, mm → Nmm) */
  D: number;
  nu: number;
  /** uniform load, N/mm² (positive downward) */
  q: number;
  /** left/right: x = 0 / x = lx; bottom/top: y = 0 / y = ly */
  edges: { left: PlateEdge; right: PlateEdge; bottom: PlateEdge; top: PlateEdge };
  nx?: number;
  ny?: number;
  /** width over which edge reactions are averaged for the design shear, model length units (default 1000 mm) */
  shearWidth?: number;
}

export interface PlateResult {
  x: number[];
  y: number[];
  /** [j][i] grids: row j at y[j], column i at x[i]; moments Nmm/mm, sagging positive */
  w: number[][];
  mx: number[][];
  my: number[][];
  mxy: number[][];
  summary: {
    wMax: number;
    mxSpan: number;
    mySpan: number;
    mxEdge: { left: number; right: number };
    myEdge: { bottom: number; top: number };
    mxyCorner: number;
    /** largest line reaction along each edge (corner nodes excluded), N/mm; 0 for a free edge */
    edgeShear: { left: number; right: number; bottom: number; top: number };
    /**
     * Design quantities (magnitudes, same units as the moments):
     * Wood–Armer bottom moments over the panel outside the held-corner zones (0.2·min(lx, ly) squares, which get corner bars),
     * Wood–Armer top moments along each edge line, the top twisting steel along each free edge,
     * and edge reactions averaged over shearWidth.
     */
    design: {
      mxBottom: number;
      myBottom: number;
      edgeTop: { left: number; right: number; bottom: number; top: number };
      freeEdgeTop: { left: number; right: number; bottom: number; top: number };
      edgeShear: { left: number; right: number; bottom: number; top: number };
    };
  };
  /** sum of all vertical support reactions, N (equals q·lx·ly) */
  reactions: { total: number };
  /** line reaction along each edge (per unit length, corner nodes excluded): positions along the edge and values */
  edgeReaction: Record<'left' | 'right' | 'bottom' | 'top', { pos: number[]; v: number[] }>;
}

// monomials and their derivatives in normalised element coordinates (ξ, η) ∈ [0, 1]²
const P = (s: number, t: number) => [1, s, t, s * s, s * t, t * t, s ** 3, s * s * t, s * t * t, t ** 3, s ** 3 * t, s * t ** 3];
const Ps = (s: number, t: number) => [0, 1, 0, 2 * s, t, 0, 3 * s * s, 2 * s * t, t * t, 0, 3 * s * s * t, t ** 3];
const Pt = (s: number, t: number) => [0, 0, 1, 0, s, 2 * t, 0, s * s, 2 * s * t, 3 * t * t, s ** 3, 3 * s * t * t];
const Pss = (s: number, t: number) => [0, 0, 0, 2, 0, 0, 6 * s, 2 * t, 0, 0, 6 * s * t, 0];
const Ptt = (s: number, t: number) => [0, 0, 0, 0, 0, 2, 0, 0, 2 * s, 6 * t, 0, 6 * s * t];
const Pst = (s: number, t: number) => [0, 0, 0, 0, 1, 0, 0, 2 * s, 2 * t, 0, 3 * s * s, 3 * t * t];

const CORNERS: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];

function inverseC(): number[][] {
  const C: number[][] = [];
  for (const [s, t] of CORNERS) C.push(P(s, t), Ps(s, t), Pt(s, t));
  const inv: number[][] = Array.from({ length: 12 }, () => new Array<number>(12).fill(0));
  for (let k = 0; k < 12; k++) {
    const col = solveDense(C, [...Array(12).keys()].map((i) => (i === k ? 1 : 0)))!;
    for (let i = 0; i < 12; i++) inv[i][k] = col[i];
  }
  return inv;
}
const CINV = inverseC();

const rowTimes = (r: number[], M: number[][]) => M[0].map((_, j) => r.reduce((s, ri, i) => s + ri * M[i][j], 0));

function elementOperators(hx: number, hy: number) {
  const T = [1, hx, hy, 1, hx, hy, 1, hx, hy, 1, hx, hy];
  const scale = (v: number[], f: number) => v.map((x, i) => x * T[i] * f);
  const N = (s: number, t: number) => scale(rowTimes(P(s, t), CINV), 1);
  const Bxx = (s: number, t: number) => scale(rowTimes(Pss(s, t), CINV), 1 / (hx * hx));
  const Byy = (s: number, t: number) => scale(rowTimes(Ptt(s, t), CINV), 1 / (hy * hy));
  const Bxy = (s: number, t: number) => scale(rowTimes(Pst(s, t), CINV), 1 / (hx * hy));
  return { N, Bxx, Byy, Bxy };
}

const GP = [0.5 - Math.sqrt(0.15), 0.5, 0.5 + Math.sqrt(0.15)];
const GW = [5 / 18, 8 / 18, 5 / 18];

/**
 * Wood–Armer design moments from (m_x, m_y, m_xy): bottom (x, y) and top (x, y) as non-negative magnitudes.
 * Bottom: m_x + |m_xy|, m_y + |m_xy|; where one goes negative it is set to 0 and the other becomes m + m_xy²/|m|.
 * Top: the same with m − |m_xy|.
 */
export function woodArmer(mx: number, my: number, mxy: number): { xb: number; yb: number; xt: number; yt: number } {
  const t = Math.abs(mxy);
  const t2 = mxy * mxy;
  let xb = mx + t;
  let yb = my + t;
  if (xb < 0) { xb = 0; yb = Math.abs(mx) > 1e-12 ? my + t2 / Math.abs(mx) : my + t; }
  if (yb < 0) { yb = 0; xb = Math.abs(my) > 1e-12 ? Math.max(0, mx + t2 / Math.abs(my)) : Math.max(0, mx + t); }
  let xt = mx - t;
  let yt = my - t;
  if (xt > 0) { xt = 0; yt = Math.abs(mx) > 1e-12 ? my - t2 / Math.abs(mx) : my - t; }
  if (yt > 0) { yt = 0; xt = Math.abs(my) > 1e-12 ? Math.min(0, mx - t2 / Math.abs(my)) : Math.min(0, mx - t); }
  const z = (v: number) => (Math.abs(v) < 1e-15 ? 0 : v);
  return { xb: z(Math.max(0, xb)), yb: z(Math.max(0, yb)), xt: z(Math.max(0, -xt)), yt: z(Math.max(0, -yt)) };
}

export function analysePlate(m: PlateModel): PlateResult {
  const nx = m.nx ?? 24;
  const ny = m.ny ?? 24;
  if (!(m.lx > 0 && m.ly > 0 && m.D > 0)) throw new InputError('Plate dimensions and stiffness must be positive.');
  const hx = m.lx / nx;
  const hy = m.ly / ny;
  const { D, nu } = m;
  const op = elementOperators(hx, hy);

  // element stiffness and load vector (identical for every element of the regular mesh)
  const Ke = Array.from({ length: 12 }, () => new Array<number>(12).fill(0));
  const fe = new Array<number>(12).fill(0);
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      const s = GP[a];
      const t = GP[b];
      const wgt = GW[a] * GW[b] * hx * hy;
      const bxx = op.Bxx(s, t);
      const byy = op.Byy(s, t);
      const bxy = op.Bxy(s, t);
      const n = op.N(s, t);
      for (let i = 0; i < 12; i++) {
        fe[i] += wgt * m.q * n[i];
        for (let j = 0; j < 12; j++)
          Ke[i][j] += wgt * D * (bxx[i] * bxx[j] + byy[i] * byy[j] + nu * (bxx[i] * byy[j] + byy[i] * bxx[j]) + 2 * (1 - nu) * bxy[i] * bxy[j]);
      }
    }

  const nNodes = (nx + 1) * (ny + 1);
  const node = (i: number, j: number) => j * (nx + 1) + i;
  const elemDofs = (i: number, j: number) =>
    [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)].flatMap((nd) => [3 * nd, 3 * nd + 1, 3 * nd + 2]);

  // boundary conditions: w = 0 and the tangential slope = 0 on supported edges; normal slope = 0 if fixed
  const fixed = new Uint8Array(3 * nNodes);
  const edge = (e: PlateEdge, nodes: number[], tangential: number, normal: number) => {
    if (e === 'free') return;
    for (const nd of nodes) {
      fixed[3 * nd] = 1;
      fixed[3 * nd + tangential] = 1;
      if (e === 'fixed') fixed[3 * nd + normal] = 1;
    }
  };
  const col = (i: number) => [...Array(ny + 1).keys()].map((j) => node(i, j));
  const row = (j: number) => [...Array(nx + 1).keys()].map((i) => node(i, j));
  edge(m.edges.left, col(0), 2, 1);
  edge(m.edges.right, col(nx), 2, 1);
  edge(m.edges.bottom, row(0), 1, 2);
  edge(m.edges.top, row(ny), 1, 2);

  const map = new Int32Array(3 * nNodes).fill(-1);
  let nFree = 0;
  for (let d = 0; d < 3 * nNodes; d++) if (!fixed[d]) map[d] = nFree++;
  if (nFree === 0) throw new InputError('The plate is fully restrained.');

  let hb = 0;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const fd = elemDofs(i, j).map((d) => map[d]).filter((d) => d >= 0);
      hb = Math.max(hb, Math.max(...fd) - Math.min(...fd));
    }
  const w1 = hb + 1;
  const band = new Float64Array(nFree * w1); // band[i*w1 + (j-i)] for j ≥ i
  const F = new Float64Array(nFree);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const dofs = elemDofs(i, j);
      for (let a = 0; a < 12; a++) {
        const ga = map[dofs[a]];
        if (ga < 0) continue;
        F[ga] += fe[a];
        for (let b = 0; b < 12; b++) {
          const gb = map[dofs[b]];
          if (gb >= ga) band[ga * w1 + (gb - ga)] += Ke[a][b];
        }
      }
    }

  // banded Cholesky A = UᵀU (U stored in place of the upper band)
  for (let i = 0; i < nFree; i++) {
    const jEnd = Math.min(nFree - 1, i + hb);
    for (let j = i; j <= jEnd; j++) {
      let s = band[i * w1 + (j - i)];
      for (let k = Math.max(0, j - hb); k < i; k++) s -= band[k * w1 + (i - k)] * band[k * w1 + (j - k)];
      if (j === i) {
        if (s <= 0) throw new InputError('The plate supports form a mechanism — restrain more edges.');
        band[i * w1] = Math.sqrt(s);
      } else band[i * w1 + (j - i)] = s / band[i * w1];
    }
  }
  const y = new Float64Array(nFree);
  for (let i = 0; i < nFree; i++) {
    let s = F[i];
    for (let k = Math.max(0, i - hb); k < i; k++) s -= band[k * w1 + (i - k)] * y[k];
    y[i] = s / band[i * w1];
  }
  const sol = new Float64Array(nFree);
  for (let i = nFree - 1; i >= 0; i--) {
    let s = y[i];
    for (let j = i + 1; j <= Math.min(nFree - 1, i + hb); j++) s -= band[i * w1 + (j - i)] * sol[j];
    sol[i] = s / band[i * w1];
  }
  const d = new Float64Array(3 * nNodes);
  for (let g = 0; g < 3 * nNodes; g++) d[g] = map[g] >= 0 ? sol[map[g]] : 0;

  // nodal moments averaged over the adjacent elements; vertical reactions R = −(K·d − F) at restrained w dofs
  const sum = { mx: new Float64Array(nNodes), my: new Float64Array(nNodes), mxy: new Float64Array(nNodes) };
  const cnt = new Float64Array(nNodes);
  const react = new Float64Array(nNodes);
  const cornerOps = CORNERS.map(([s, t]) => ({ bxx: op.Bxx(s, t), byy: op.Byy(s, t), bxy: op.Bxy(s, t) }));
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const dofs = elemDofs(i, j);
      const de = dofs.map((g) => d[g]);
      for (let k = 0; k < 4; k++) {
        const g = dofs[3 * k];
        if (!fixed[g]) continue;
        let f = -fe[3 * k];
        for (let b = 0; b < 12; b++) f += Ke[3 * k][b] * de[b];
        react[g / 3] -= f;
      }
      const nodesE = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)];
      cornerOps.forEach((c, k) => {
        const wxx = c.bxx.reduce((s, v, a) => s + v * de[a], 0);
        const wyy = c.byy.reduce((s, v, a) => s + v * de[a], 0);
        const wxy = c.bxy.reduce((s, v, a) => s + v * de[a], 0);
        const nd = nodesE[k];
        sum.mx[nd] += -D * (wxx + nu * wyy);
        sum.my[nd] += -D * (wyy + nu * wxx);
        sum.mxy[nd] += -D * (1 - nu) * wxy;
        cnt[nd] += 1;
      });
    }

  const xs = [...Array(nx + 1).keys()].map((i) => i * hx);
  const ys = [...Array(ny + 1).keys()].map((j) => j * hy);
  const grid = (f: (nd: number) => number) => ys.map((_, j) => xs.map((_, i) => f(node(i, j))));
  const w = grid((nd) => d[3 * nd]);
  const mx = grid((nd) => sum.mx[nd] / cnt[nd]);
  const my = grid((nd) => sum.my[nd] / cnt[nd]);
  const mxy = grid((nd) => sum.mxy[nd] / cnt[nd]);

  const mid = (n: number, f: (k: number) => number) => (n % 2 === 0 ? f(n / 2) : (f((n - 1) / 2) + f((n + 1) / 2)) / 2);
  const flat = (g: number[][]) => g.flat();
  const summary: PlateResult['summary'] = {
    wMax: Math.max(...flat(w)),
    mxSpan: Math.max(0, ...flat(mx)),
    mySpan: Math.max(0, ...flat(my)),
    mxEdge: { left: mid(ny, (j) => mx[j][0]), right: mid(ny, (j) => mx[j][nx]) },
    myEdge: { bottom: mid(nx, (i) => my[0][i]), top: mid(nx, (i) => my[ny][i]) },
    mxyCorner: Math.max(Math.abs(mxy[0][0]), Math.abs(mxy[0][nx]), Math.abs(mxy[ny][0]), Math.abs(mxy[ny][nx])),
    edgeShear: {
      left: edgeMax([...Array(ny - 1).keys()].map((k) => node(0, k + 1)), hy),
      right: edgeMax([...Array(ny - 1).keys()].map((k) => node(nx, k + 1)), hy),
      bottom: edgeMax([...Array(nx - 1).keys()].map((k) => node(k + 1, 0)), hx),
      top: edgeMax([...Array(nx - 1).keys()].map((k) => node(k + 1, ny)), hx),
    },
    design: { mxBottom: 0, myBottom: 0, edgeTop: { left: 0, right: 0, bottom: 0, top: 0 }, freeEdgeTop: { left: 0, right: 0, bottom: 0, top: 0 }, edgeShear: { left: 0, right: 0, bottom: 0, top: 0 } },
  };
  // ---------- design quantities ----------
  const cz = 0.2 * Math.min(m.lx, m.ly);
  const held = (a: PlateEdge, b: PlateEdge) => a !== 'free' && b !== 'free';
  const cornersHeld = [
    { x: 0, y: 0, on: held(m.edges.left, m.edges.bottom) },
    { x: m.lx, y: 0, on: held(m.edges.right, m.edges.bottom) },
    { x: 0, y: m.ly, on: held(m.edges.left, m.edges.top) },
    { x: m.lx, y: m.ly, on: held(m.edges.right, m.edges.top) },
  ].filter((c) => c.on);
  const inCornerZone = (i: number, j: number) => cornersHeld.some((c) => Math.abs(xs[i] - c.x) <= cz + 1e-9 && Math.abs(ys[j] - c.y) <= cz + 1e-9);
  const wa = (i: number, j: number) => woodArmer(mx[j][i], my[j][i], mxy[j][i]);
  let mxBottom = 0;
  let myBottom = 0;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      if (inCornerZone(i, j)) continue;
      const d = wa(i, j);
      mxBottom = Math.max(mxBottom, d.xb);
      myBottom = Math.max(myBottom, d.yb);
    }
  const lineMax = (pts: [number, number][], f: (d: ReturnType<typeof woodArmer>) => number) =>
    Math.max(0, ...pts.filter(([i, j]) => !inCornerZone(i, j)).map(([i, j]) => f(wa(i, j))));
  const lines = {
    left: [...Array(ny + 1).keys()].map((j) => [0, j] as [number, number]),
    right: [...Array(ny + 1).keys()].map((j) => [nx, j] as [number, number]),
    bottom: [...Array(nx + 1).keys()].map((i) => [i, 0] as [number, number]),
    top: [...Array(nx + 1).keys()].map((i) => [i, ny] as [number, number]),
  };
  const edgeTop = {
    left: m.edges.left === 'fixed' ? lineMax(lines.left, (d) => d.xt) : 0,
    right: m.edges.right === 'fixed' ? lineMax(lines.right, (d) => d.xt) : 0,
    bottom: m.edges.bottom === 'fixed' ? lineMax(lines.bottom, (d) => d.yt) : 0,
    top: m.edges.top === 'fixed' ? lineMax(lines.top, (d) => d.yt) : 0,
  };
  const freeEdgeTop = {
    left: m.edges.left === 'free' ? lineMax(lines.left, (d) => Math.max(d.xt, d.yt)) : 0,
    right: m.edges.right === 'free' ? lineMax(lines.right, (d) => Math.max(d.xt, d.yt)) : 0,
    bottom: m.edges.bottom === 'free' ? lineMax(lines.bottom, (d) => Math.max(d.xt, d.yt)) : 0,
    top: m.edges.top === 'free' ? lineMax(lines.top, (d) => Math.max(d.xt, d.yt)) : 0,
  };
  const width = m.shearWidth ?? 1000;
  const inner = (n: number) => [...Array(n - 1).keys()].map((k) => k + 1);
  summary.design = {
    mxBottom, myBottom, edgeTop, freeEdgeTop,
    edgeShear: {
      left: edgeAvg(inner(ny).map((k) => node(0, k)), inner(ny).map((k) => ys[k]), hy),
      right: edgeAvg(inner(ny).map((k) => node(nx, k)), inner(ny).map((k) => ys[k]), hy),
      bottom: edgeAvg(inner(nx).map((k) => node(k, 0)), inner(nx).map((k) => xs[k]), hx),
      top: edgeAvg(inner(nx).map((k) => node(k, ny)), inner(nx).map((k) => xs[k]), hx),
    },
  };
  /** largest line reaction averaged over `width` along the edge (corner nodes excluded) */
  function edgeAvg(nodes: number[], pos: number[], trib: number): number {
    const r = nodes.map((nd) => Math.abs(react[nd]) / trib);
    let best = 0;
    for (let a = 0; a < r.length; a++) {
      let sum = 0;
      let cnt = 0;
      for (let b = 0; b < r.length; b++) if (Math.abs(pos[b] - pos[a]) <= width / 2 + 1e-9) { sum += r[b]; cnt++; }
      best = Math.max(best, sum / cnt);
    }
    return best;
  }
  function edgeMax(nodes: number[], trib: number): number {
    return Math.max(0, ...nodes.map((nd) => Math.abs(react[nd]) / trib));
  }
  const total = react.reduce((s, v) => s + v, 0);
  const line = (nodes: number[], pos: number[], trib: number) => ({ pos, v: nodes.map((nd) => Math.abs(react[nd]) / trib) });
  const edgeReaction = {
    left: line(inner(ny).map((k) => node(0, k)), inner(ny).map((k) => ys[k]), hy),
    right: line(inner(ny).map((k) => node(nx, k)), inner(ny).map((k) => ys[k]), hy),
    bottom: line(inner(nx).map((k) => node(k, 0)), inner(nx).map((k) => xs[k]), hx),
    top: line(inner(nx).map((k) => node(k, ny)), inner(nx).map((k) => xs[k]), hx),
  };
  return { x: xs, y: ys, w, mx, my, mxy, summary, reactions: { total }, edgeReaction };
}
