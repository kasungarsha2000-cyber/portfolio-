// 3D model of the designed beam: web and flange, support columns, main bars in their layers, top bars, and every link.
// Units are mm; x along the beam, y up, z across.
import { Group, Vector3 } from 'three';
import type { BeamResult } from '../engine/beam/types';
import { fmt } from '../engine/report/format';
import { SCENE_COLOURS } from './colours';
import { arrow, barMesh, box, spread, type Bar, type LabelSpec } from './slabScene';

const SUPPORT_DEPTH = 500;
const evenly = (a: number, b: number, n: number) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)));

function positions(r: BeamResult) {
  const inp = r.input;
  const n = inp.clearSpans.length;
  const X: number[] = [];
  let x = 0;
  for (let s = 0; s <= n; s++) {
    X[s] = x;
    x += inp.supportWidths[s] + (s < n ? inp.clearSpans[s] : 0);
  }
  return { X, L: x, n };
}

/** z extent of the flange: both sides for a T, one side for an L */
function flangeZ(r: BeamResult): [number, number] {
  const { shape, bw, beff } = r.layout.section;
  return shape === 'L' ? [-bw / 2, -bw / 2 + beff] : [-beff / 2, beff / 2];
}

export function buildBeamScene(r: BeamResult, opts: { showLoads: boolean }): Group {
  const g = new Group();
  g.name = 'beam-scene';
  if (r.layout.spans.length === 0) return g;
  const inp = r.input;
  const lay = r.layout;
  const { shape, bw, h, hf } = lay.section;
  const flanged = shape !== 'rect' && hf > 0;
  const { X, L, n } = positions(r);
  const c = lay.cnom;

  // concrete: the web (below the flange) and the flange
  g.add(box('slab', new Vector3(0, 0, -bw / 2), new Vector3(L, flanged ? h - hf : h, bw / 2), SCENE_COLOURS.slab, { opacity: 0.35, edges: true }));
  if (flanged) {
    const [z0, z1] = flangeZ(r);
    g.add(box('flange', new Vector3(0, h - hf, z0), new Vector3(L, h, z1), SCENE_COLOURS.slab, { opacity: 0.35, edges: true }));
  }

  const supports = new Group();
  supports.name = 'supports';
  for (let s = 0; s <= n; s++) {
    const end = s === 0 ? inp.ends.left : s === n ? inp.ends.right : 'pin';
    if (end === 'free') continue;
    const t = Math.max(inp.supportWidths[s], 20);
    const mid = X[s] + inp.supportWidths[s] / 2;
    const half = Math.max(bw / 2 + 50, t / 2);
    supports.add(box(`support-${s}`, new Vector3(mid - t / 2, -SUPPORT_DEPTH, -half), new Vector3(mid + t / 2, 0, half), end === 'fixed' ? SCENE_COLOURS.fixed : SCENE_COLOURS.support));
  }
  g.add(supports);

  const linkDia = Math.max(...lay.links.map((l) => l.dia), 8);
  const side = c + linkDia;
  // vertical gap between bar layers, for the picture (8.2 with the recommended k values)
  const clear = (dia: number) => Math.max(dia, inp.aggregate + 5, 20);

  // bottom bars: the outer layer, then the second layer
  const b = lay.bottom;
  const bottom: Bar[] = [];
  if (b.n > 0) {
    const zs = (k: number) => evenly(-bw / 2 + side + b.dia / 2, bw / 2 - side - b.dia / 2, k);
    const y1 = c + linkDia + b.dia / 2;
    for (const z of zs(b.perLayer)) bottom.push({ a: new Vector3(c, y1, z), b: new Vector3(L - c, y1, z), dia: b.dia });
    if (b.layers === 2) {
      const y2 = y1 + b.dia + clear(b.dia);
      for (const z of zs(b.n - b.perLayer)) bottom.push({ a: new Vector3(c, y2, z), b: new Vector3(L - c, y2, z), dia: b.dia });
    }
  }
  // top bars over the supports
  const top: Bar[] = [];
  for (const t of lay.top) {
    const xa = Math.max(c, X[t.atSupport] - t.lengthLeft);
    const xb = Math.min(L - c, X[t.atSupport] + inp.supportWidths[t.atSupport] + t.lengthRight);
    const yt = h - c - linkDia - t.dia / 2;
    const per = t.layers === 2 ? Math.ceil(t.n / 2) : t.n;
    for (const z of evenly(-bw / 2 + side + t.dia / 2, bw / 2 - side - t.dia / 2, per)) top.push({ a: new Vector3(xa, yt, z), b: new Vector3(xb, yt, z), dia: t.dia });
    if (t.layers === 2)
      for (const z of evenly(-bw / 2 + side + t.dia / 2, bw / 2 - side - t.dia / 2, t.n - per)) top.push({ a: new Vector3(xa, yt - t.dia - clear(t.dia), z), b: new Vector3(xb, yt - t.dia - clear(t.dia), z), dia: t.dia });
  }
  // full-length top bars (hangers, compression or reversal steel), just inside the support bars
  const tf = lay.topFull;
  const hanger: Bar[] = [];
  if (tf.n > 0) {
    const yh = h - c - linkDia - tf.dia / 2;
    for (const z of evenly(-bw / 2 + side + tf.dia / 2, bw / 2 - side - tf.dia / 2, tf.n)) hanger.push({ a: new Vector3(c, yh, z), b: new Vector3(L - c, yh, z), dia: tf.dia });
  }
  // links: a closed loop per two legs at every link position of each span
  const links: Bar[] = [];
  for (let i = 0; i < n; i++) {
    const l = lay.links[i];
    if (!l) continue;
    const xFace = X[i] + inp.supportWidths[i];
    const ln = inp.clearSpans[i];
    const zo = bw / 2 - c - l.dia / 2;
    const y0 = c + l.dia / 2;
    const y1 = h - c - l.dia / 2;
    const loops: [number, number][] = [[-zo, zo]];
    if (l.legs === 4) loops.push([-zo / 3, zo / 3]);
    for (const dx of spread(ln, l.spacing)) {
      const x = xFace + ln / 2 + dx;
      for (const [za, zb] of loops) {
        links.push(
          { a: new Vector3(x, y0, za), b: new Vector3(x, y1, za), dia: l.dia },
          { a: new Vector3(x, y0, zb), b: new Vector3(x, y1, zb), dia: l.dia },
          { a: new Vector3(x, y0, za), b: new Vector3(x, y0, zb), dia: l.dia },
          { a: new Vector3(x, y1, za), b: new Vector3(x, y1, zb), dia: l.dia },
        );
      }
    }
  }
  for (const m of [
    barMesh('bars-bottom', bottom, SCENE_COLOURS.bottom),
    barMesh('bars-top', top, SCENE_COLOURS.top),
    barMesh('bars-hanger', hanger, tf.reversal ? SCENE_COLOURS.W : SCENE_COLOURS.hanger),
    barMesh('links', links, SCENE_COLOURS.link),
  ]) if (m) g.add(m);

  if (opts.showLoads) {
    const loads = new Group();
    loads.name = 'loads';
    const sw = r.groups.find((x) => x.id === 'actions')?.steps.find((s) => s.id === 'self-weight')?.result?.value ?? 0;
    const G = sw + inp.loads.superimposedG;
    const [z0, z1] = flanged ? flangeZ(r) : [-bw / 2, bw / 2];
    const zG = z0 + (z1 - z0) * 0.2;
    const zQ = (z0 + z1) / 2;
    const zW = z0 + (z1 - z0) * 0.8;
    for (const dx of spread(Math.max(L - 600, 0), 700)) {
      arrow(loads, L / 2 + dx, zG, h, G / 4, SCENE_COLOURS.G);
      arrow(loads, L / 2 + dx, zQ, h, inp.loads.qk / 4, SCENE_COLOURS.Q);
      arrow(loads, L / 2 + dx, zW, h, (inp.loads.wk ?? 0) / 4, SCENE_COLOURS.W);
    }
    g.add(loads);
  }
  return g;
}

/** Span lengths, section sizes and bar marks the 3D view writes beside the beam. */
export function beamLabelSpecs(r: BeamResult): LabelSpec[] {
  const out: LabelSpec[] = [];
  if (r.layout.spans.length === 0) return out;
  const inp = r.input;
  const lay = r.layout;
  const { bw, h, beff, shape } = lay.section;
  const { X, L, n } = positions(r);
  const zFront = shape === 'rect' ? bw / 2 : flangeZ(r)[1];
  const zBack = shape === 'rect' ? -bw / 2 : flangeZ(r)[0];
  for (let i = 0; i < n; i++) {
    const mid = X[i] + inp.supportWidths[i] + inp.clearSpans[i] / 2;
    out.push({ text: `l_eff = ${fmt(lay.spans[i] / 1000, 2)} m`, at: [mid, h + 300, zFront + 80], tone: 'dim' });
    const l = lay.links[i];
    // links below the beam, clear of the span length above it
    if (l) out.push({ text: `H${l.dia} @ ${l.spacing}`, at: [mid, -380, zFront + 160], tone: 'bar' });
  }
  // section sizes spread along the first span so they do not pile up at the end of the beam
  const x1 = X[0] + inp.supportWidths[0];
  const ln1 = inp.clearSpans[0];
  out.push({ text: `h = ${h} mm`, at: [-160, h / 2, zFront], tone: 'dim', side: 'left' });
  out.push({ text: `b_w = ${bw} mm`, at: [L + 160, h / 2, zFront], tone: 'dim', side: 'right' });
  if (shape !== 'rect') out.push({ text: `b_eff = ${fmt(beff, 0)} mm`, at: [x1 + ln1 * 0.25, h + 140, zBack], tone: 'dim' });
  out.push({ text: `${lay.bottom.n}H${lay.bottom.dia} B`, at: [X[0] + inp.supportWidths[0] + inp.clearSpans[0] * 0.8, -700, zFront + 200], tone: 'bar' });
  for (const t of lay.top) out.push({ text: `${t.n}H${t.dia} T`, at: [X[t.atSupport] + inp.supportWidths[t.atSupport] / 2, h + 380, zBack], tone: 'top' });
  if (lay.topFull.n > 0) out.push({ text: `${lay.topFull.n}H${lay.topFull.dia} T (full length)`, at: [L / 2, h + 900, zBack], tone: 'top' });
  return out;
}
