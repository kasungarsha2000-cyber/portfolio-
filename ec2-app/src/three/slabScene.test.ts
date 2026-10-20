import { Box3, Vector3, type InstancedMesh, type Object3D } from 'three';
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { designTwoWaySlab } from '../engine/slab/twoWay';
import { buildSlabScene, labelSpecs } from './slabScene';

const count = (g: Object3D, name: string) => (g.getObjectByName(name) as InstancedMesh | undefined)?.count ?? 0;
const size = (g: Object3D) => new Box3().setFromObject(g).getSize(new Vector3());

describe('buildSlabScene', () => {
  const single = designOneWaySlab(EXAMPLES.singleSpan);

  test('single span: 14 bottom bars across the 3 m display width, no top bars', () => {
    const g = buildSlabScene(single, { showLoads: false });
    expect(count(g, 'bars-bottom')).toBe(Math.floor(3000 / 225) + 1);
    expect(count(g, 'bars-top')).toBe(0);
    expect(count(g, 'bars-distribution')).toBeGreaterThan(0);
  });

  test('the model is as long as the clear span plus both supports', () => {
    const g = buildSlabScene(single, { showLoads: false });
    expect(Math.abs(size(g).x - (3800 + 200 + 200))).toBeLessThanOrEqual(1);
    expect(Math.abs(size(g).z - 3000)).toBeLessThanOrEqual(1);
  });

  test('continuous slab: a row of top bars over each interior support', () => {
    const r = designOneWaySlab(EXAMPLES.continuous);
    const g = buildSlabScene(r, { showLoads: false });
    const perRow = r.layout.top.map((t) => Math.floor(3000 / t.spacing) + 1);
    expect(r.layout.top.length).toBe(2);
    expect(count(g, 'bars-top')).toBe(perRow.reduce((a, b) => a + b, 0));
  });

  test('load arrows only when asked for', () => {
    expect(buildSlabScene(single, { showLoads: false }).getObjectByName('loads')).toBeUndefined();
    const loads = buildSlabScene(single, { showLoads: true }).getObjectByName('loads')!;
    expect(loads.children.length).toBeGreaterThan(0);
  });

  test('two-way panel: both bottom layers over the full panel', () => {
    const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
    const g = buildSlabScene(r, { showLoads: false });
    expect(count(g, 'bars-bottom')).toBeGreaterThan(0);
    expect(count(g, 'bars-bottom-y')).toBeGreaterThan(0);
    const s = size(g);
    expect(Math.abs(s.x - (3800 + 400))).toBeLessThanOrEqual(1);
    expect(Math.abs(s.z - (5800 + 400))).toBeLessThanOrEqual(1);
  });

  test('wind uplift adds the full-length top layer', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, h: 150, loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: -6 } });
    expect(count(buildSlabScene(r, { showLoads: false }), 'bars-top')).toBe(Math.floor(3000 / r.layout.topFull!.spacing) + 1);
  });

  test('corner bars of a two-way panel are drawn top and bottom at each held corner', () => {
    const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
    expect(count(buildSlabScene(r, { showLoads: false }), 'bars-corner')).toBeGreaterThan(0);
  });
});


describe('labelSpecs: the dimensions and bar marks written into the 3D view', () => {
  test('a one-way strip labels each effective span, the depth and the bars', () => {
    const r = designOneWaySlab(EXAMPLES.continuous);
    const t = labelSpecs(r).map((l) => l.text);
    expect(t.filter((x) => x.startsWith('l_eff'))).toHaveLength(3);
    expect(t).toContain('h = 175 mm');
    expect(t).toContain(`H${r.layout.bottom.dia} @ ${r.layout.bottom.spacing} B1`);
    expect(t).toContain(`H${r.layout.top[0].dia} @ ${r.layout.top[0].spacing} T1`);
  });

  test('a two-way panel labels both spans', () => {
    const t = labelSpecs(designTwoWaySlab(TWO_WAY_EXAMPLE)).map((l) => l.text);
    expect(t).toContain('l_x = 4.00 m');
    expect(t).toContain('l_y = 6.00 m');
  });

  test('labels are kept out of the model, so they never change its size', () => {
    const g = buildSlabScene(designOneWaySlab(EXAMPLES.singleSpan), { showLoads: false });
    expect(g.getObjectByName('labels')).toBeUndefined();
  });
});
