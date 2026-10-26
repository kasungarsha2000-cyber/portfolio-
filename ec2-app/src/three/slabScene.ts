// 3D model of the designed slab: concrete, supports, reinforcement (instanced cylinders) and optional load arrows.
// Units are mm; x along the span (l_x for a panel), y up, z across (l_y for a panel).
import {
  ArrowHelper, BoxGeometry, CylinderGeometry, DoubleSide, EdgesGeometry, Group, InstancedMesh, LineBasicMaterial, LineSegments,
  Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material, type Object3D,
} from 'three';
import { fmt } from '../engine/report/format';
import { selfWeight } from '../engine/actions/imposed';
import type { OneWaySlabInput, SlabResult, TwoWaySlabInput } from '../engine/slab/types';
import { SCENE_COLOURS } from './colours';

export { SCENE_COLOURS };

const DISPLAY_WIDTH = 3000;
const SUPPORT_DEPTH = 400;

export interface Bar { a: Vector3; b: Vector3; dia: number }

/** n positions at spacing s, centred on 0, filling `length` (floor(length/s) + 1 bars) */
export function spread(length: number, s: number): number[] {
  if (!(s > 0) || !(length >= 0)) return [];
  const n = Math.floor(length / s + 1e-9) + 1;
  return Array.from({ length: n }, (_, i) => -((n - 1) * s) / 2 + i * s);
}

export function barMesh(name: string, bars: Bar[], colour: string): InstancedMesh | null {
  if (bars.length === 0) return null;
  const mesh = new InstancedMesh(new CylinderGeometry(1, 1, 1, 14), new MeshStandardMaterial({ color: colour, roughness: 0.38, metalness: 0.55 }), bars.length);
  const up = new Vector3(0, 1, 0);
  const m = new Matrix4();
  bars.forEach((b, i) => {
    const dir = b.b.clone().sub(b.a);
    const len = dir.length();
    const q = new Quaternion().setFromUnitVectors(up, dir.normalize());
    m.compose(b.a.clone().add(b.b).multiplyScalar(0.5), q, new Vector3(b.dia / 2, len, b.dia / 2));
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = name;
  return mesh;
}

export function box(name: string, min: Vector3, max: Vector3, colour: string, opts: { opacity?: number; edges?: boolean } = {}): Object3D {
  const size = max.clone().sub(min);
  const mat = new MeshStandardMaterial({ color: colour, roughness: 0.92, metalness: 0, side: DoubleSide, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, depthWrite: opts.opacity === undefined });
  mat.userData.concrete = true;
  const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), mat);
  mesh.position.copy(min.clone().add(max).multiplyScalar(0.5));
  mesh.name = name;
  if (!opts.edges) return mesh;
  const g = new Group();
  g.name = name;
  const lines = new LineSegments(new EdgesGeometry(mesh.geometry), new LineBasicMaterial({ color: '#5f6b65' }));
  lines.position.copy(mesh.position);
  mesh.name = `${name}-body`;
  g.add(mesh, lines);
  return g;
}

export function arrow(group: Group, x: number, z: number, top: number, kNm2: number, colour: string) {
  if (Math.abs(kNm2) < 1e-9) return;
  const len = Math.min(140 + 70 * Math.abs(kNm2), 650);
  const down = kNm2 > 0;
  const dir = new Vector3(0, down ? -1 : 1, 0);
  const origin = new Vector3(x, down ? top + 20 + len : top + 20, z);
  group.add(new ArrowHelper(dir, origin, len, colour, 70, 45));
}

function loadValues(r: SlabResult) {
  const l = r.input.loads;
  return { G: selfWeight(r.layout.h).value + l.superimposedG, Q: l.qk + l.partitions, W: l.wk ?? 0 };
}

function oneWay(r: SlabResult, g: Group, showLoads: boolean) {
  const inp = r.input as OneWaySlabInput;
  const { h, cnom: c } = r.layout;
  const n = inp.clearSpans.length;
  const W = Math.min(inp.slabWidth > 0 ? inp.slabWidth : DISPLAY_WIDTH, DISPLAY_WIDTH);
  const X: number[] = [];
  let x = 0;
  for (let s = 0; s <= n; s++) {
    X[s] = x;
    x += inp.supportWidths[s];
    if (s < n) x += inp.clearSpans[s];
  }
  const L = x;
  g.add(box('slab', new Vector3(0, 0, -W / 2), new Vector3(L, h, W / 2), SCENE_COLOURS.slab, { opacity: 0.35, edges: true }));

  const supports = new Group();
  supports.name = 'supports';
  for (let s = 0; s <= n; s++) {
    const end = s === 0 ? inp.ends.left : s === n ? inp.ends.right : 'pin';
    if (end === 'free') continue;
    const t = Math.max(inp.supportWidths[s], 20);
    const mid = X[s] + inp.supportWidths[s] / 2;
    supports.add(box(`support-${s}`, new Vector3(mid - t / 2, -SUPPORT_DEPTH, -W / 2), new Vector3(mid + t / 2, 0, W / 2), end === 'fixed' ? SCENE_COLOURS.fixed : SCENE_COLOURS.support));
  }
  g.add(supports);

  const b = r.layout.bottom;
  if (b.dia > 0) {
    const yb = c + b.dia / 2;
    const bottom = spread(W, b.spacing).map((z) => ({ a: new Vector3(c, yb, z), b: new Vector3(L - c, yb, z), dia: b.dia }));
    const sec = r.sections.find((s) => s.face === 'bottom')?.secondary;
    const dist = sec && sec.dia > 0
      ? spread(L - 2 * c, sec.spacing).map((dx) => ({ a: new Vector3(L / 2 + dx, c + b.dia + sec.dia / 2, -W / 2 + c), b: new Vector3(L / 2 + dx, c + b.dia + sec.dia / 2, W / 2 - c), dia: sec.dia }))
      : [];
    const top: Bar[] = [];
    for (const t of r.layout.top) {
      const xa = Math.max(c, X[t.atSupport] - t.lengthLeft);
      const xb = Math.min(L - c, X[t.atSupport] + inp.supportWidths[t.atSupport] + t.lengthRight);
      const yt = h - c - t.dia / 2;
      for (const z of spread(W, t.spacing)) top.push({ a: new Vector3(xa, yt, z), b: new Vector3(xb, yt, z), dia: t.dia });
    }
    const tf = r.layout.topFull;
    if (tf) for (const z of spread(W, tf.spacing)) top.push({ a: new Vector3(c, h - c - tf.dia / 2, z), b: new Vector3(L - c, h - c - tf.dia / 2, z), dia: tf.dia });
    for (const m of [barMesh('bars-bottom', bottom, SCENE_COLOURS.bottom), barMesh('bars-distribution', dist, SCENE_COLOURS.distribution), barMesh('bars-top', top, SCENE_COLOURS.top)]) if (m) g.add(m);
  }

  if (showLoads) {
    const loads = new Group();
    loads.name = 'loads';
    const v = loadValues(r);
    for (const dx of spread(Math.max(L - 600, 0), 700)) {
      arrow(loads, L / 2 + dx, -W / 3, h, v.G, SCENE_COLOURS.G);
      arrow(loads, L / 2 + dx, 0, h, v.Q, SCENE_COLOURS.Q);
      arrow(loads, L / 2 + dx, W / 3, h, v.W, SCENE_COLOURS.W);
    }
    g.add(loads);
  }
}

function twoWay(r: SlabResult, g: Group, showLoads: boolean) {
  const inp = r.input as TwoWaySlabInput;
  const tw = r.layout.twoWay!;
  const { h, cnom: c } = r.layout;
  const lx = Math.min(inp.lxClear, inp.lyClear);
  const ly = Math.max(inp.lxClear, inp.lyClear);
  const t = inp.supportWidth;
  const ext = (e: keyof typeof tw.edges) => (tw.edges[e] === 'free' ? 0 : t);
  const x0 = -ext('left');
  const x1 = lx + ext('right');
  const z0 = -ext('bottom');
  const z1 = ly + ext('top');
  const xc = (x0 + x1) / 2;
  const zc = (z0 + z1) / 2;
  g.add(box('slab', new Vector3(x0, 0, z0), new Vector3(x1, h, z1), SCENE_COLOURS.slab, { opacity: 0.35, edges: true }));

  const supports = new Group();
  supports.name = 'supports';
  const col = (e: keyof typeof tw.edges) => (tw.edges[e] === 'continuous' ? SCENE_COLOURS.fixed : SCENE_COLOURS.support);
  const sb = (e: keyof typeof tw.edges, min: Vector3, max: Vector3) => { if (tw.edges[e] !== 'free' && t > 0) supports.add(box(`support-${e}`, min, max, col(e))); };
  sb('left', new Vector3(-t, -SUPPORT_DEPTH, z0), new Vector3(0, 0, z1));
  sb('right', new Vector3(lx, -SUPPORT_DEPTH, z0), new Vector3(lx + t, 0, z1));
  sb('bottom', new Vector3(x0, -SUPPORT_DEPTH, -t), new Vector3(x1, 0, 0));
  sb('top', new Vector3(x0, -SUPPORT_DEPTH, ly), new Vector3(x1, 0, ly + t));
  g.add(supports);

  const bx = r.layout.bottom;
  const by = tw.bottomY;
  if (bx.dia > 0 && by.dia > 0) {
    const yx = c + bx.dia / 2;
    const yy = c + bx.dia + by.dia / 2;
    const xBars = spread(z1 - z0 - 2 * c, bx.spacing).map((dz) => ({ a: new Vector3(x0 + c, yx, zc + dz), b: new Vector3(x1 - c, yx, zc + dz), dia: bx.dia }));
    const yBars = spread(x1 - x0 - 2 * c, by.spacing).map((dx) => ({ a: new Vector3(xc + dx, yy, z0 + c), b: new Vector3(xc + dx, yy, z1 - c), dia: by.dia }));
    const top: Bar[] = [];
    for (const [e, tb] of Object.entries(tw.topEdges) as [keyof typeof tw.edges, { dia: number; spacing: number; length: number }][]) {
      const yt = h - c - tb.dia / 2;
      const alongX = e === 'left' || e === 'right';
      const rows = alongX ? spread(z1 - z0 - 2 * c, tb.spacing).map((d) => zc + d) : spread(x1 - x0 - 2 * c, tb.spacing).map((d) => xc + d);
      for (const p of rows) {
        if (e === 'left') top.push({ a: new Vector3(x0 + c, yt, p), b: new Vector3(Math.min(tb.length, x1 - c), yt, p), dia: tb.dia });
        if (e === 'right') top.push({ a: new Vector3(Math.max(lx - tb.length, x0 + c), yt, p), b: new Vector3(x1 - c, yt, p), dia: tb.dia });
        if (e === 'bottom') top.push({ a: new Vector3(p, yt, z0 + c), b: new Vector3(p, yt, Math.min(tb.length, z1 - c)), dia: tb.dia });
        if (e === 'top') top.push({ a: new Vector3(p, yt, Math.max(ly - tb.length, z0 + c)), b: new Vector3(p, yt, z1 - c), dia: tb.dia });
      }
    }
    const tm = tw.topMesh;
    if (tm) {
      const ytx = h - c - tm.x.dia / 2;
      const yty = h - c - tm.x.dia - tm.y.dia / 2;
      for (const dz of spread(z1 - z0 - 2 * c, tm.x.spacing)) top.push({ a: new Vector3(x0 + c, ytx, zc + dz), b: new Vector3(x1 - c, ytx, zc + dz), dia: tm.x.dia });
      for (const dx of spread(x1 - x0 - 2 * c, tm.y.spacing)) top.push({ a: new Vector3(xc + dx, yty, z0 + c), b: new Vector3(xc + dx, yty, z1 - c), dia: tm.y.dia });
    }
    const cornerBars: Bar[] = [];
    const cb = tw.corners;
    if (cb) {
      const L = cb.length;
      for (const [ex, ez] of cb.held) {
        const cx = ex === 'left' ? 0 : lx;
        const cz2 = ez === 'bottom' ? 0 : ly;
        const sx = ex === 'left' ? 1 : -1;
        const sz = ez === 'bottom' ? 1 : -1;
        const n = Math.floor(L / cb.spacing) + 1;
        for (const y of [c + cb.dia / 2, h - c - cb.dia / 2]) {
          for (let k = 0; k < n; k++) {
            const off = Math.min(c + k * cb.spacing, L);
            cornerBars.push({ a: new Vector3(cx + sx * c, y, cz2 + sz * off), b: new Vector3(cx + sx * L, y, cz2 + sz * off), dia: cb.dia });
            cornerBars.push({ a: new Vector3(cx + sx * off, y, cz2 + sz * c), b: new Vector3(cx + sx * off, y, cz2 + sz * L), dia: cb.dia });
          }
        }
      }
    }
    for (const m of [barMesh('bars-bottom', xBars, SCENE_COLOURS.bottom), barMesh('bars-bottom-y', yBars, SCENE_COLOURS.bottomY), barMesh('bars-top', top, SCENE_COLOURS.top), barMesh('bars-corner', cornerBars, SCENE_COLOURS.corner)]) if (m) g.add(m);
  }

  if (showLoads) {
    const loads = new Group();
    loads.name = 'loads';
    const v = loadValues(r);
    const xs = spread(Math.max(lx - 600, 0), 900);
    const zs = spread(Math.max(ly - 600, 0), 900);
    xs.forEach((dx, i) => zs.forEach((dz, j) => {
      const kind = (i + j) % 2 === 0 ? 'G' : 'Q';
      arrow(loads, lx / 2 + dx, ly / 2 + dz, h, v[kind], SCENE_COLOURS[kind]);
    }));
    if (v.W) for (const dx of spread(Math.max(lx - 1200, 0), 1200)) arrow(loads, lx / 2 + dx, ly / 2, h, v.W, SCENE_COLOURS.W);
    g.add(loads);
  }
}

export function buildSlabScene(r: SlabResult, opts: { showLoads: boolean }): Group {
  const g = new Group();
  g.name = 'slab-scene';
  if (r.kind === 'two-way' && r.layout.twoWay) twoWay(r, g, opts.showLoads);
  else if (r.kind === 'one-way' && r.layout.spans.length > 0) oneWay(r, g, opts.showLoads);
  return g;
}

/** Free the GPU resources of a scene built by buildSlabScene. */
export function disposeScene(o: Object3D): void {
  o.traverse((n) => {
    const m = n as Mesh;
    m.geometry?.dispose();
    const mat = m.material as (Material & { map?: { dispose(): void } | null }) | Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else {
      mat?.map?.dispose(); // label sprites carry a canvas texture
      mat?.dispose();
    }
  });
}

export interface LabelSpec {
  /** engineering shorthand (l_eff, h), drawn with subscripts */
  text: string;
  /** mm, in the model's coordinates */
  at: [number, number, number];
  tone?: 'dim' | 'bar' | 'top';
  /** the label sits to this side of the point (it grows away from the member); centred on it when not given */
  side?: 'left' | 'right';
}

/** The span lengths, depth and bar marks the 3D view writes beside the model (kept out of the model itself). */
export function labelSpecs(r: SlabResult): LabelSpec[] {
  const { h } = r.layout;
  const out: LabelSpec[] = [];
  if (r.kind === 'two-way' && r.layout.twoWay) {
    const inp = r.input as TwoWaySlabInput;
    const tw = r.layout.twoWay;
    const lx = Math.min(inp.lxClear, inp.lyClear);
    const ly = Math.max(inp.lxClear, inp.lyClear);
    out.push(
      { text: `l_x = ${fmt(tw.lx / 1000, 2)} m`, at: [lx / 2, h + 160, ly + 80], tone: 'dim' },
      { text: `l_y = ${fmt(tw.ly / 1000, 2)} m`, at: [lx + 80, h + 160, ly * 0.72], tone: 'dim' },
      { text: `h = ${h} mm`, at: [-120, h / 2, ly], tone: 'dim', side: 'left' },
      { text: `H${r.layout.bottom.dia} @ ${r.layout.bottom.spacing} B1`, at: [lx * 0.8, -420, ly + 200], tone: 'bar' },
      { text: `H${tw.bottomY.dia} @ ${tw.bottomY.spacing} B2`, at: [lx + 250, -450, ly * 0.1], tone: 'bar' },
    );
    for (const [e, t] of Object.entries(tw.topEdges) as [string, { dia: number; spacing: number }][]) {
      const at: [number, number, number] = e === 'left' ? [0, h + 380, ly / 2] : e === 'right' ? [lx, h + 380, ly / 2] : e === 'bottom' ? [lx / 2, h + 380, 0] : [lx / 2, h + 380, ly];
      out.push({ text: `H${t.dia} @ ${t.spacing} T1`, at, tone: 'top' });
    }
    return out;
  }
  if (r.layout.spans.length === 0) return out;
  const inp = r.input as OneWaySlabInput;
  const n = inp.clearSpans.length;
  const W = Math.min(inp.slabWidth > 0 ? inp.slabWidth : DISPLAY_WIDTH, DISPLAY_WIDTH);
  const X: number[] = [];
  let x = 0;
  for (let s = 0; s <= n; s++) {
    X[s] = x;
    x += inp.supportWidths[s] + (s < n ? inp.clearSpans[s] : 0);
  }
  for (let i = 0; i < n; i++)
    out.push({ text: `l_eff = ${fmt(r.layout.spans[i] / 1000, 2)} m`, at: [X[i] + inp.supportWidths[i] + inp.clearSpans[i] / 2, h + 170, W / 2 + 60], tone: 'dim' });
  out.push({ text: `h = ${h} mm`, at: [-140, h / 2, W / 2], tone: 'dim', side: 'left' });
  if (r.layout.bottom.dia > 0)
    out.push({ text: `H${r.layout.bottom.dia} @ ${r.layout.bottom.spacing} B1`, at: [X[0] + inp.supportWidths[0] + inp.clearSpans[0] * 0.8, -200, W / 2 + 200], tone: 'bar' });
  for (const t of r.layout.top) out.push({ text: `H${t.dia} @ ${t.spacing} T1`, at: [X[t.atSupport] + inp.supportWidths[t.atSupport] / 2, h + 260, -W / 2], tone: 'top' });
  if (r.layout.topFull) out.push({ text: `H${r.layout.topFull.dia} @ ${r.layout.topFull.spacing} T (uplift)`, at: [x / 2, h + 460, -W / 2], tone: 'top' });
  return out;
}
