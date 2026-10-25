// @vitest-environment jsdom
import { designColumn } from '../engine/column/design';
import { linkLevels } from '../engine/column/detailing';
import { COLUMN_EXAMPLES } from '../engine/column/examples';
import { groupFigures } from './figures';
import { columnElevationSvg, columnSectionSvg } from './svg/columnSection';

const isXml = (svg: string) => !new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror');
const plain = (svg: string) => svg.replace(/<[^>]+>/g, '');
const discs = (svg: string) => (svg.match(/<circle[^>]*r="(?!1\.8")[\d.]+" fill="#1f2933"/g) ?? []).length;

const ex = COLUMN_EXAMPLES;
const DESIGNS = {
  braced: designColumn(ex.braced),
  slender: designColumn(ex.slender),
  unbraced: designColumn(ex.unbraced),
  biaxial: designColumn(ex.biaxial),
  kUnbraced: designColumn({ ...ex.braced, restraint: { z: { mode: 'k', braced: false, k1: 1, k2: 2 }, y: { mode: 'figure', case: 'd' } } }),
  overloaded: designColumn({ ...ex.slender, NEd: 20000 }),
  ties: designColumn({ ...ex.braced, b: 400, h: 600, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } }),
};

describe('column figures', () => {
  test.each(Object.entries(DESIGNS))('%s: every figure is valid XML, with no NaN, <use> or <pattern>', (_k, r) => {
    const figs = Object.values(groupFigures(r)).flat();
    expect(figs.length).toBeGreaterThanOrEqual(5);
    for (const f of figs) {
      expect.soft(isXml(f.svg), f.title).toBe(true);
      expect.soft(f.svg, f.title).not.toMatch(/NaN|Infinity|<use|<pattern/);
    }
  });

  test('each figure follows the step it illustrates; the drawings close the detailing', () => {
    const f = groupFigures(DESIGNS.braced);
    expect(f['slenderness-z'].map((x) => [x.title, x.after])).toEqual([['Effective length about z', 'l0-z']]);
    expect(f['moment-y'].map((x) => [x.title, x.after])).toEqual([['Moments along the column about y', 'MEd-y']]);
    expect(f['resistance-z'].map((x) => [x.title, x.after])).toEqual([['N–M interaction about z', 'MRd-z']]);
    expect(f.biaxial.map((x) => [x.title, x.after])).toEqual([['Biaxial interaction (5.39)', 'biax-check']]);
    expect(f.detailing.map((x) => [x.title, x.after])).toEqual([['Cross-section', undefined], ['Elevation', undefined]]);
  });

  test('a failed input draws nothing', () => {
    expect(groupFigures(designColumn({ ...ex.braced, h: 1300 }))).toEqual({});
  });

  test('the cross-section: one disc per bar, the bar mark, the links, b, h and c_nom', () => {
    const r = DESIGNS.braced;
    const svg = columnSectionSvg(r);
    const L = r.layout;
    expect(discs(svg)).toBe(L.bars.n);
    const t = plain(svg);
    expect(t).toContain(`${L.bars.n}H${L.bars.dia}`);
    expect(t).toContain(`H${L.link.dia} links @ ${L.link.spacing}`);
    expect(t).toContain('h = 400');
    expect(t).toContain('b = 300');
    expect(t).toContain(`cnom = ${L.cnom}`);
  });

  test('cross-ties are drawn and named where bars are more than 150 mm from a held bar', () => {
    const r = DESIGNS.ties;
    expect(r.layout.link.ties).toBeGreaterThan(0);
    expect(plain(columnSectionSvg(r))).toContain(`${r.layout.link.ties} cross-tie`);
  });

  test('the elevation: one link line per level, the zones, the lap and the clear height', () => {
    const r = DESIGNS.braced;
    const L = r.layout;
    const svg = columnElevationSvg(r);
    const levels = linkLevels({ l: L.l, spacing: L.link.spacing, spacingEnd: L.link.spacingEnd, endZone: L.link.endZone, bottomZone: L.link.bottomZone });
    expect((svg.match(/data-link="1"/g) ?? []).length).toBe(levels.length);
    const t = plain(svg);
    expect(t).toContain(`l = ${L.l}`);
    expect(t).toContain(`lap ${Math.round(L.lap)}`);
    expect(t).toContain(`H${L.link.dia} @ ${L.link.spacingEnd}`);
    expect(t).toContain(`H${L.link.dia} @ ${L.link.spacing}`);
  });

  test('the interaction diagram marks the design point and the resistance at N_Ed', () => {
    const svg = groupFigures(DESIGNS.braced)['resistance-z'][0].svg;
    const t = plain(svg);
    expect(t).toContain('NEd');
    expect(t).toContain('MRd,z');
    expect(t).toContain('MEd,z');
  });
});

describe('interaction diagram labels', () => {
  /** rough box of each text element: width ≈ 0.55 × size per character, from its anchor */
  function boxes(svg: string) {
    return [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>(.*?)<\/text>/g)].map((m) => {
      const [x, y, size] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const label = m[5].replace(/<[^>]+>/g, '');
      const w = 0.55 * size * label.length;
      const x0 = m[4] === 'start' ? x : m[4] === 'end' ? x - w : x - w / 2;
      return { label, x0, x1: x0 + w, y0: y - size, y1: y + 2 };
    });
  }
  const overlap = (a: ReturnType<typeof boxes>[number], b: ReturnType<typeof boxes>[number]) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

  test.each([['braced, about y (M_Ed near the axis)', DESIGNS.braced, 'y'], ['braced, about z', DESIGNS.braced, 'z'], ['slender, about z', DESIGNS.slender, 'z']] as const)('%s: N_Ed, M_Ed and M_Rd labels do not overlap', (_n, r, ax) => {
    const svg = groupFigures(r)[`resistance-${ax}`][0].svg;
    const b = boxes(svg).filter((x) => /^(NEd|MEd|MRd)/.test(x.label));
    expect(b.length).toBe(3);
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(overlap(b[i], b[j]), `${b[i].label} / ${b[j].label}`).toBe(false);
  });
});
