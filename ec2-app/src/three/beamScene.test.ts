import { Box3, Vector3, type InstancedMesh, type Object3D } from 'three';
import { designBeam } from '../engine/beam/design';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
import { buildBeamScene, beamLabelSpecs } from './beamScene';
import { buildScene, sceneLabels } from './scene';

const count = (g: Object3D, name: string) => (g.getObjectByName(name) as InstancedMesh | undefined)?.count ?? 0;
const size = (g: Object3D) => new Box3().setFromObject(g).getSize(new Vector3());

describe('buildBeamScene', () => {
  const single = designBeam(BEAM_EXAMPLES.single);
  const tee = designBeam(BEAM_EXAMPLES.continuous);

  test('links per span: floor(l_n / s) + 1, each a closed loop of four segments per two legs', () => {
    for (const r of [single, tee]) {
      const g = buildBeamScene(r, { showLoads: false });
      const expected = r.input.clearSpans.reduce((t, ln, i) => {
        const l = r.layout.links[i];
        return t + (Math.floor(ln / l.spacing + 1e-9) + 1) * 4 * (l.legs / 2);
      }, 0);
      expect(count(g, 'links')).toBe(expected);
    }
  });

  test('bars: every bottom bar, the top bars at each support and the full-length top bars', () => {
    const g = buildBeamScene(tee, { showLoads: false });
    expect(count(g, 'bars-bottom')).toBe(tee.layout.bottom.n);
    expect(count(g, 'bars-top')).toBe(tee.layout.top.reduce((t, x) => t + x.n, 0));
    expect(count(g, 'bars-hanger')).toBe(tee.layout.topFull.n);
  });

  test('the model is as long as the clear spans plus the supports, as wide as the flange', () => {
    const g = buildBeamScene(tee, { showLoads: false });
    const L = tee.input.clearSpans.reduce((a, b) => a + b, 0) + tee.input.supportWidths.reduce((a, b) => a + b, 0);
    expect(Math.abs(size(g).x - L)).toBeLessThanOrEqual(1);
    expect(size(g).z).toBeCloseTo(tee.layout.section.beff, 0);
    expect(g.getObjectByName('flange')).toBeDefined();
    expect(buildBeamScene(single, { showLoads: false }).getObjectByName('flange')).toBeUndefined();
  });

  test('supports under each supported end, none at a free end', () => {
    const c = designBeam(BEAM_EXAMPLES.cantilever);
    const g = buildBeamScene(c, { showLoads: false });
    expect(g.getObjectByName('support-0')).toBeDefined();
    expect(g.getObjectByName('support-1')).toBeUndefined();
  });

  test('load arrows only when asked for', () => {
    expect(buildBeamScene(single, { showLoads: false }).getObjectByName('loads')).toBeUndefined();
    expect(buildBeamScene(single, { showLoads: true }).getObjectByName('loads')!.children.length).toBeGreaterThan(0);
  });

  test('labels: spans, section and bar marks', () => {
    const t = beamLabelSpecs(tee).map((s) => s.text);
    expect(t).toEqual(expect.arrayContaining(['l_eff = 7.30 m', 'b_w = 300 mm', `${tee.layout.bottom.n}H${tee.layout.bottom.dia} B`]));
    expect(t.some((x) => /^b_eff = /.test(x))).toBe(true);
    for (const l of tee.layout.top) expect(t).toContain(`${l.n}H${l.dia} T`);
    expect(t.some((x) => x.startsWith('H8 @'))).toBe(true);
  });

  test('a failed design draws nothing', () => {
    const bad = designBeam({ ...BEAM_EXAMPLES.single, clearSpans: [1000] });
    expect(buildBeamScene(bad, { showLoads: false }).children.length).toBe(0);
    expect(beamLabelSpecs(bad)).toEqual([]);
  });

  test('the shared entry points dispatch on the member', () => {
    expect(buildScene(single, { showLoads: false }).name).toBe('beam-scene');
    expect(sceneLabels(single).length).toBeGreaterThan(0);
  });
});
