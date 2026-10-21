// 3D model of the designed column between two floors: the concrete, the bars, the starter bars lapped at the bottom,
// and a closed link (with its cross-ties) at every level. Units are mm; x across h, y up, z across b.
import { ArrowHelper, Group, Vector3 } from 'three';
import { linkLevels } from '../engine/column/detailing';
import type { ColumnResult } from '../engine/column/types';
import { fmt } from '../engine/report/format';
import { SCENE_COLOURS } from './colours';
import { barMesh, box, type Bar, type LabelSpec } from './slabScene';

const FLOOR = 200;
const STUB = 300;

export function buildColumnScene(r: ColumnResult, opts: { showLoads: boolean }): Group {
  const g = new Group();
  g.name = 'column-scene';
  const L = r.layout;
  if (L.bars.n === 0) return g;
  const { b, h, l } = L;
  const reach = Math.max(1.6 * h, 900);
  const reachZ = Math.max(1.6 * b, 900);
  g.add(box('column', new Vector3(-h / 2, 0, -b / 2), new Vector3(h / 2, l, b / 2), SCENE_COLOURS.slab, { opacity: 0.35, edges: true }));
  g.add(box('floor-below', new Vector3(-reach, -FLOOR, -reachZ), new Vector3(reach, 0, reachZ), SCENE_COLOURS.support, { opacity: 0.22, edges: true }));
  g.add(box('floor-above', new Vector3(-reach, l, -reachZ), new Vector3(reach, l + FLOOR, reachZ), SCENE_COLOURS.support, { opacity: 0.22, edges: true }));
  g.add(box('stub-below', new Vector3(-h / 2, -FLOOR - STUB, -b / 2), new Vector3(h / 2, -FLOOR, b / 2), SCENE_COLOURS.slab, { opacity: 0.25 }));
  g.add(box('stub-above', new Vector3(-h / 2, l + FLOOR, -b / 2), new Vector3(h / 2, l + FLOOR + STUB, b / 2), SCENE_COLOURS.slab, { opacity: 0.25 }));

  const dia = L.bars.dia;
  const t = L.link.dia;
  const main: Bar[] = [];
  const starter: Bar[] = [];
  for (const p of L.bars.at) {
    main.push({ a: new Vector3(p.y, 0, p.z), b: new Vector3(p.y, l + FLOOR + STUB, p.z), dia });
    // the starter bar sits just inside the column bar it laps with
    const k = 1 - (dia + 2) / Math.max(Math.hypot(p.y, p.z), 1);
    starter.push({ a: new Vector3(p.y * k, -FLOOR - STUB, p.z * k), b: new Vector3(p.y * k, L.lap, p.z * k), dia });
  }
  // links: the closed loop on its centre line, and the cross-ties of the held middle bars
  const Y = h / 2 - L.cnom - t / 2;
  const Z = b / 2 - L.cnom - t / 2;
  const Ybar = h / 2 - (L.cnom + t + dia / 2);
  const Zbar = b / 2 - (L.cnom + t + dia / 2);
  const tiesZ = new Set<number>();
  const tiesY = new Set<number>();
  for (const p of L.bars.at) {
    if (!p.restrained) continue;
    const onB = Math.abs(Math.abs(p.y) - Ybar) < 1e-6 && Math.abs(Math.abs(p.z) - Zbar) > 1e-6;
    const onH = Math.abs(Math.abs(p.z) - Zbar) < 1e-6 && Math.abs(Math.abs(p.y) - Ybar) > 1e-6;
    if (onB) tiesZ.add(Math.round(p.z * 1000) / 1000);
    if (onH) tiesY.add(Math.round(p.y * 1000) / 1000);
  }
  const links: Bar[] = [];
  for (const y of linkLevels({ l, spacing: L.link.spacing, spacingEnd: L.link.spacingEnd, endZone: L.link.endZone, bottomZone: L.link.bottomZone })) {
    links.push(
      { a: new Vector3(-Y, y, -Z), b: new Vector3(Y, y, -Z), dia: t },
      { a: new Vector3(Y, y, -Z), b: new Vector3(Y, y, Z), dia: t },
      { a: new Vector3(Y, y, Z), b: new Vector3(-Y, y, Z), dia: t },
      { a: new Vector3(-Y, y, Z), b: new Vector3(-Y, y, -Z), dia: t },
    );
    for (const z of tiesZ) links.push({ a: new Vector3(-Y, y, z), b: new Vector3(Y, y, z), dia: t });
    for (const x of tiesY) links.push({ a: new Vector3(x, y, -Z), b: new Vector3(x, y, Z), dia: t });
  }
  for (const m of [barMesh('bars-main', main, SCENE_COLOURS.bottom), barMesh('bars-starter', starter, SCENE_COLOURS.top), barMesh('links', links, SCENE_COLOURS.link)]) if (m) g.add(m);

  if (opts.showLoads) {
    const loads = new Group();
    loads.name = 'loads';
    const len = Math.min(400 + r.input.NEd / 4, 1400);
    const top = l + FLOOR + STUB + 40;
    loads.add(new ArrowHelper(new Vector3(0, -1, 0), new Vector3(0, top + len, 0), len, SCENE_COLOURS.G, 140, 90));
    g.add(loads);
  }
  return g;
}

/** Sizes, height and bar marks the 3D view writes beside the column. */
export function columnLabelSpecs(r: ColumnResult): LabelSpec[] {
  const L = r.layout;
  if (L.bars.n === 0) return [];
  const { b, h, l } = L;
  return [
    { text: `h = ${h} mm`, at: [0, -FLOOR - STUB - 160, b / 2 + 60], tone: 'dim' },
    { text: `b = ${b} mm`, at: [h / 2 + 160, -FLOOR - STUB - 160, 0], tone: 'dim' },
    { text: `l = ${fmt(l / 1000, 2)} m`, at: [-h / 2 - 380, l / 2, b / 2], tone: 'dim' },
    { text: `${L.bars.n}H${L.bars.dia}`, at: [h / 2 + 260, l * 0.62, b / 2], tone: 'bar' },
    { text: `H${L.link.dia} @ ${L.link.spacing} (${L.link.spacingEnd} at the ends)`, at: [h / 2 + 260, l * 0.42, b / 2], tone: 'bar' },
    { text: `lap ${fmt(L.lap, 0)} mm`, at: [-h / 2 - 300, L.lap / 2, b / 2], tone: 'top' },
  ];
}
