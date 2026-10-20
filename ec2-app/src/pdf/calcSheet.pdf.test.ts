import { designBeam } from '../engine/beam/design';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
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
  test('A4 with 42 pt (15 mm) side margins', () => {
    expect(def.pageSize).toBe('A4');
    const m = def.pageMargins as number[];
    expect([m[0], m[2]]).toEqual([42, 42]);
  });

  test('header names the tool and footer numbers the pages, except on the cover', () => {
    expect(JSON.stringify((def.header as Fn)(2, 3))).toContain('EC2 RC Design Studio');
    expect(JSON.stringify((def.footer as Fn)(2, 3))).toContain('Page 2 of 3');
    expect(JSON.stringify((def.header as Fn)(1, 3) ?? '')).not.toContain('EC2');
    expect(JSON.stringify((def.footer as Fn)(1, 3))).not.toContain('Page');
    expect(JSON.stringify((def.footer as Fn)(1, 3))).toContain('kasunsamarasinghe.com');
  });

  test('the report runs cover, disclaimer, about, contents, figures, inputs, results, calculation, references', () => {
    const order = ['Calculation report', 'Disclaimer', 'About this tool', '"toc"', 'List of figures', '1 Input data', '2 Results summary', '3 Calculation', '4 References'];
    let at = -1;
    for (const k of order) {
      const i = json.indexOf(k, at + 1);
      expect(i, k).toBeGreaterThan(at);
      at = i;
    }
  });

  test('contents and the list of figures are generated from the headings and figure titles', () => {
    const tocs: Record<string, unknown>[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>;
        if (o.toc) tocs.push(o.toc as Record<string, unknown>);
        Object.values(o).forEach(walk);
      }
    };
    walk(def.content);
    expect(tocs.map((t) => t.id ?? 'main')).toEqual(['main', 'figures']);
    expect(json).toContain('"text":"3.1 Materials"');
    const shot = JSON.stringify(buildDocDefinition(r, { date: '2026-10-19' }, { logoSvg: LOGO, tex: texToSvg, snapshotPng: 'data:image/png;base64,AAAA' }).content);
    expect(shot).toMatch(/"text":"Figure 1: 3D view of the design","tocItem":"figures"/);
    expect(json).toMatch(/"text":"Figure \d+: Stress block, strains and forces","tocItem":"figures"/);
  });

  test('1.5 line spacing throughout', () => {
    expect(def.defaultStyle).toMatchObject({ lineHeight: 1.5 });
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

  test('without a 3D snapshot the PDF says why, and with one it shows it after the inputs', () => {
    expect(json).toContain('3D view not available');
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

describe('beam report', () => {
  const beam = designBeam(BEAM_EXAMPLES.continuous);
  const bdef = buildDocDefinition(beam, { project: 'Library annex', date: '2026-10-20' }, { logoSvg: LOGO, tex: texToSvg });
  const bjson = JSON.stringify(bdef.content);

  test('the cover names the beam and its section', () => {
    expect(bjson).toContain('Continuous T-beam');
    expect(bjson).toContain('300 × 550 mm');
    expect(JSON.stringify((bdef.header as Fn)(2, 3))).toContain('Continuous T-beam, 300 × 550 mm');
    expect(bjson).not.toContain('h_f =');
  });

  test('the inputs: member and section, materials, loads per metre run, options, National Annex, 3D view', () => {
    for (const s of ['1.1 Member and geometry', '1.2 Materials and durability', '1.3 Loads and combinations', '1.4 Analysis and design options', '1.5 National Annex', '1.6 3D view of the design'])
      expect(bjson).toContain(`"text":"${s}"`);
    expect(bjson).toContain('Flange thickness');
    expect(bjson).toContain('15.00 kN/m"');
    expect(bjson).not.toContain('kN/m²');
  });

  test('the results list the bars as marks and the links of each span', () => {
    expect(bjson).toContain(`${beam.layout.bottom.n}H${beam.layout.bottom.dia} B`);
    expect(bjson).toMatch(/Links: span 1 H8 @ \d+, 2 legs/);
    expect(bjson).not.toContain('per metre width');
  });

  test('the list of figures includes the beam sketches', () => {
    for (const t of ['Effective flange width (EN 1992-1-1 Figure 5.3)', 'Cross-section: Span 1', 'Truss model for the links', 'Reinforcement detail'])
      expect(bjson).toMatch(new RegExp(`"text":"Figure \\d+: ${t.replace(/[()]/g, '\\$&')}","tocItem":"figures"`));
  });

  test('every group of the beam calculation appears, and the about page describes the beam method', () => {
    for (const g of beam.groups) expect(bjson).toContain(JSON.stringify(g.title).slice(1, -1));
    expect(bjson).toContain('analysed as a continuous beam');
  });

  test('file name says Beam', () => {
    expect(pdfFileName({ project: 'Library annex', date: '2026-10-20' }, 'beam')).toBe('EC2-Beam-library-annex-2026-10-20.pdf');
  });
});

describe('professional report format', () => {
  const header = (p: number, n: number) => JSON.stringify((def.header as Fn)(p, n));

  test('every sheet after the cover carries a title block: project, member, prepared by, date, checked by, sheet n of N', () => {
    const h = header(4, 31);
    for (const s of ['Project', 'Library annex', 'Member', 'One-way slab, single span', 'Prepared by', 'A. Student', 'Date', '2026-10-19', 'Checked by', 'Sheet', '4 of 31']) expect(h).toContain(s);
  });

  test('section headings are banded and still feed the contents', () => {
    const tables: Record<string, unknown>[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>;
        if (o.headlineLevel === 1) tables.push(o);
        Object.values(o).forEach(walk);
      }
    };
    walk(def.content);
    const h1 = tables.find((t) => JSON.stringify(t).includes('"text":"3 Calculation"'))!;
    expect(h1.table).toBeDefined();
    expect(JSON.stringify(h1)).toContain('"tocItem":true');
    expect(JSON.stringify(h1)).toContain('"fillColor"');
  });

  test('PASS and FAIL are tags with a coloured background', () => {
    expect(json).toMatch(/"text":" PASS ","bold":true,"color":"#15803d","background":"#dcfce7"/);
  });

  test('the cover has a document control table', () => {
    expect(json).toContain('Document control');
    expect(json).toContain('First issue');
  });
});
