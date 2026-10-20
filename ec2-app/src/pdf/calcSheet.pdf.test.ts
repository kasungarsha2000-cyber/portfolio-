import { DOCS, refText } from '../engine/report/docs';
import { EXAMPLES } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { texToSvg } from '../render/tex';
import { buildDocDefinition, DISCLAIMER, pdfFileName, pdfSvg, vfsFromSource } from './calcSheet';

const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 147 100"><path d="M0 0h147v100H0z"/></svg>';
const r = designOneWaySlab(EXAMPLES.singleSpan);
const def = buildDocDefinition(r, { project: 'Library annex', student: 'A. Student', date: '2026-10-19' }, { logoSvg: LOGO, tex: texToSvg });
const json = JSON.stringify(def.content);
const has = (s: string) => json.includes(JSON.stringify(s).slice(1, -1));

type Fn = (page: number, pages: number) => unknown;

function svgNodes(n: unknown, out: string[] = []): string[] {
  if (Array.isArray(n)) n.forEach((x) => svgNodes(x, out));
  else if (n && typeof n === 'object') {
    const o = n as Record<string, unknown>;
    if (typeof o.svg === 'string') out.push(o.svg);
    Object.values(o).forEach((v) => svgNodes(v, out));
  }
  return out;
}

describe('PDF calc sheet', () => {
  test('A4 with 40 pt side margins', () => {
    expect(def.pageSize).toBe('A4');
    const m = def.pageMargins as number[];
    expect([m[0], m[2]]).toEqual([40, 40]);
  });

  test('header names the tool and footer numbers the pages', () => {
    expect(JSON.stringify((def.header as Fn)(1, 3))).toContain('EC2 RC Design Studio');
    expect(JSON.stringify((def.footer as Fn)(1, 3))).toContain('Page 1 of 3');
  });

  test('cover block: project, student, date and both annex labels', () => {
    for (const s of ['Library annex', 'A. Student', '2026-10-19', r.profileLabel, 'EN 1990 recommended values']) expect(json).toContain(s);
  });

  test('every group title appears, in order', () => {
    let at = -1;
    for (const g of r.groups) {
      const i = json.indexOf(JSON.stringify(g.title).slice(1, -1), at + 1);
      expect(i).toBeGreaterThan(at);
      at = i;
    }
  });

  test("every step's references appear", () => {
    for (const g of r.groups) for (const s of g.steps) for (const ref of s.refs) expect(has(refText(ref))).toBe(true);
  });

  test('references list every document used, with its edition', () => {
    for (const d of r.docs) expect(has(DOCS[d].full)).toBe(true);
  });

  test('the disclaimer appears verbatim', () => {
    expect(DISCLAIMER).toBe('Educational tool for learning Eurocode 2 design. Results must be checked by a qualified engineer before use in any real project.');
    expect(json).toContain(DISCLAIMER);
  });

  test('equations and drawings are self-contained SVG (no <use>)', () => {
    const svgs = svgNodes(def.content);
    expect(svgs.length).toBeGreaterThan(20);
    for (const s of svgs) expect(s).not.toContain('<use');
  });

  test('every SVG node has a numeric size (pdfmake draws NaN paths otherwise)', () => {
    const nodes: Record<string, unknown>[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>;
        if (typeof o.svg === 'string') nodes.push(o);
        Object.values(o).forEach(walk);
      }
    };
    walk(def.content);
    for (const n of nodes) expect(typeof n.width === 'number' || Array.isArray(n.fit)).toBe(true);
  });

  test('without a 3D snapshot the PDF says how to add one', () => {
    expect(json).toContain('3D view not included');
    const withShot = buildDocDefinition(r, { date: '2026-10-19' }, { logoSvg: LOGO, tex: texToSvg, snapshotPng: 'data:image/png;base64,AAAA' });
    expect(JSON.stringify(withShot.content)).toContain('data:image/png;base64,AAAA');
  });

  test('file name: project slug and date', () => {
    expect(pdfFileName({ project: 'Library annex — Level 2', date: '2026-10-19' })).toBe('EC2-Slab-library-annex-level-2-2026-10-19.pdf');
    expect(pdfFileName({ date: '2026-10-19' })).toBe('EC2-Slab-design-2026-10-19.pdf');
  });

  test('the Roboto fonts are read from the pdfmake font file without running it', async () => {
    const src = (await import('pdfmake/build/vfs_fonts.js?raw')).default;
    const vfs = vfsFromSource(src);
    expect(Object.keys(vfs)).toEqual(expect.arrayContaining(['Roboto-Regular.ttf', 'Roboto-Medium.ttf', 'Roboto-Italic.ttf', 'Roboto-MediumItalic.ttf']));
  });

  test('notes and titles carry proper subscripts (pdfmake sub runs)', () => {
    expect(json).toContain('{"text":"ck,cube","sub":true}');
    expect(json).toContain('"alignment":"center"');
  });

  test('bending and shear groups open with their annotated diagrams', () => {
    expect(json).toContain('Design value: 20.77 kN/m');
    expect(json).toContain('Design value: 21.59 kNm/m');
  });
});


describe('drawings in the PDF', () => {
  test('text is set in Roboto and the gap pdfmake puts at each run boundary is taken back, except before a space', () => {
    const svg = '<svg><text x="0" y="0" font-family="\'Plus Jakarta Sans\', Arial" font-size="12"><tspan>ε</tspan><tspan dy="3.6" font-size="8.6">cu2</tspan><tspan dy="-3.6"> = 3.5</tspan></text></svg>';
    expect(pdfSvg(svg)).toBe('<svg><text x="0" y="0" font-family="Roboto" font-size="12"><tspan>ε</tspan><tspan dx="-2.97" dy="3.6" font-size="8.6">cu2</tspan><tspan dy="-3.6"> = 3.5</tspan></text></svg>');
  });
});
