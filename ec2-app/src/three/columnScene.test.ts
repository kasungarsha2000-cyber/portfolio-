import { Box3, Vector3, type InstancedMesh, type Object3D } from 'three';
import { designColumn } from '../engine/column/design';
import { linkLevels } from '../engine/column/detailing';
import { COLUMN_EXAMPLES } from '../engine/column/examples';
import { buildColumnScene, columnLabelSpecs } from './columnScene';
import { buildScene, homeView, sceneLabels } from './scene';

const count = (g: Object3D, name: string) => (g.getObjectByName(name) as InstancedMesh | undefined)?.count ?? 0;
const size = (g: Object3D) => new Box3().setFromObject(g).getSize(new Vector3());

describe('buildColumnScene', () => {
  const braced = designColumn(COLUMN_EXAMPLES.braced);
  const ties = designColumn({ ...COLUMN_EXAMPLES.braced, b: 400, h: 600, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } });

  test('every bar, and every starter bar lapped at the bottom', () => {
    const g = buildColumnScene(braced, { showLoads: false });
    expect(count(g, 'bars-main')).toBe(braced.layout.bars.n);
    expect(count(g, 'bars-starter')).toBe(braced.layout.bars.n);
  });

  test('a closed link at every level, with the cross-ties', () => {
    for (const r of [braced, ties]) {
      const L = r.layout;
      const levels = linkLevels({ l: L.l, spacing: L.link.spacing, spacingEnd: L.link.spacingEnd, endZone: L.link.endZone, bottomZone: L.link.bottomZone }).length;
      expect(count(buildColumnScene(r, { showLoads: false }), 'links')).toBe(levels * (4 + L.link.ties));
    }
  });

  test('the column stands between two floors, h across x and b across z', () => {
    const g = buildColumnScene(braced, { showLoads: false });
    const col = g.getObjectByName('column')!;
    const s = size(col);
    expect(s.x).toBeCloseTo(400, 0);
    expect(s.z).toBeCloseTo(300, 0);
    expect(s.y).toBeCloseTo(3500, 0);
    expect(g.getObjectByName('floor-below')).toBeDefined();
    expect(g.getObjectByName('floor-above')).toBeDefined();
  });

  test('the axial load arrow only when loads are shown', () => {
    expect(buildColumnScene(braced, { showLoads: true }).getObjectByName('loads')).toBeDefined();
    expect(buildColumnScene(braced, { showLoads: false }).getObjectByName('loads')).toBeUndefined();
  });

  test('labels: sizes, height and bar marks; the dispatcher picks the column', () => {
    const t = columnLabelSpecs(braced).map((x) => x.text);
    expect(t).toEqual(expect.arrayContaining(['b × h = 300 × 400 mm', 'l = 3.50 m', `${braced.layout.bars.n}H${braced.layout.bars.dia}`]));
    // one size label, so the two sizes never sit on top of each other
    expect(t.filter((x) => /^[bh] = /.test(x))).toEqual([]);
    expect(sceneLabels(braced).length).toBe(t.length);
    expect(buildScene(braced, { showLoads: false }).name).toBe('column-scene');
    expect(homeView(braced)).toEqual([0.62, 0.32, 1]);
  });

  test('a failed design draws an empty model', () => {
    const r = designColumn({ ...COLUMN_EXAMPLES.braced, h: 1300 });
    expect(buildColumnScene(r, { showLoads: false }).children.length).toBe(0);
    expect(columnLabelSpecs(r)).toEqual([]);
  });
});
