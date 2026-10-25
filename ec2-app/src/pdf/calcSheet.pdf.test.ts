import { designBeam } from '../engine/beam/design';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
import { designColumn } from '../engine/column/design';
import { COLUMN_EXAMPLES } from '../engine/column/examples';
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
    expect(JSON.stringify((bdef.header as Fn)(2, 3))).toContain('calculation report, continuous T-beam');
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

describe('column report', () => {
  const col = designColumn(COLUMN_EXAMPLES.braced);
  const cdef = buildDocDefinition(col, { project: 'Library annex', date: '2026-10-21' }, { logoSvg: LOGO, tex: texToSvg });
  const cjson = JSON.stringify(cdef.content);
  const chas = (t: string) => cjson.includes(JSON.stringify(t).slice(1, -1));

  test('the cover and the running header name the column, its size and its bars', () => {
    expect(chas('Braced column')).toBe(true);
    expect(chas('300 × 400 mm, l = 3.50 m')).toBe(true);
    expect(chas(`Bars: ${col.layout.bars.n}H${col.layout.bars.dia}`)).toBe(true);
    expect(JSON.stringify((cdef.header as Fn)(2, 3))).toContain('calculation report, braced column');
  });

  test('the inputs: geometry and restraints, materials, design actions, options', () => {
    for (const t of ['Clear height l', 'Restraint about z (across h)', 'braced, k₁ = 0.60, k₂ = 0.60', 'Design actions', 'Axial force ', '1600 kN', '60.0 / −30.0 kNm', 'Nominal curvature (5.8.8)']) expect(chas(t), t).toBe(true);
    expect(chas('Superimposed dead load')).toBe(false);
  });

  test('the results give M_Ed, M_Rd and the steel for both directions', () => {
    expect(chas('About z')).toBe(true);
    expect(chas('About y (slender)')).toBe(true);
    expect(chas(`${col.layout.bars.nb} per b-face`)).toBe(true);
  });

  test('every group, the column sketches in the list of figures, the column disclaimer and method', () => {
    for (const g of col.groups) expect(chas(g.title), g.title).toBe(true);
    expect(chas('N–M interaction about z')).toBe(true);
    expect(chas('Effective length about y')).toBe(true);
    expect(chas('Circular and L-shaped columns')).toBe(true);
    expect(chas('designed as an isolated member')).toBe(true);
    expect(chas('Deflection by calculation')).toBe(false);
  });

  test('every SVG node of the column report has a numeric size and no NaN', () => {
    for (const svg of svgNodes(cdef.content)) expect(svg).not.toMatch(/NaN|Infinity/);
  });

  test('characteristic loads: the inputs list them, and the combination is in the calculation', () => {
    const c2 = designColumn(COLUMN_EXAMPLES.characteristic);
    const j = JSON.stringify(buildDocDefinition(c2, { project: 'Library annex', date: '2026-10-25' }, { logoSvg: LOGO, tex: texToSvg }).content);
    const has2 = (t: string) => j.includes(JSON.stringify(t).slice(1, -1));
    for (const t of ['characteristic loads, combined by the tool (Expression 6.10)', '800 kN', '300 kN', 'B — offices', 'included (25 kN/m³)', '30.0 / −15.0 kNm', '12.0 / −6.0 kNm']) expect(has2(t), t).toBe(true);
    expect(has2('Design axial force (Expression 6.10)')).toBe(true);
    expect(chas('0Eqp')).toBe(true);
  });

  test('file name says Column', () => {
    expect(pdfFileName({ project: 'Library annex', date: '2026-10-21' }, 'column')).toBe('EC2-Column-library-annex-2026-10-21.pdf');
  });
});

describe('section headings are never left at the foot of a page', () => {
  type Pb = (node: unknown, following: unknown[]) => boolean;
  const pb = def.pageBreakBefore as unknown as Pb;
  const head = { headlineLevel: 1, startPosition: { verticalRatio: 0.5 } };
  const ownText = { text: '3.8 Slenderness', style: 'h2', tocItem: true };

  test('a heading followed only by its own text moves to the next page', () => {
    expect(pb(head, [ownText])).toBe(true);
    expect(pb(head, [])).toBe(true);
  });

  test('a heading with a calculation row under it stays', () => {
    expect(pb(head, [ownText, { table: {} }, { text: 'Ref.' }, { text: 'Calculation' }, { text: 'Output' }, { text: 'Longitudinal bars' }])).toBe(false);
    expect(pb(head, [ownText, { text: [{ text: 'A' }, { text: 's', sub: true }] }])).toBe(false);
    expect(pb(head, [ownText, { svg: '<svg/>' }])).toBe(false);
  });

  test('a heading with only the table head under it moves (the head goes with its first row)', () => {
    expect(pb(head, [ownText, { table: {} }, { text: 'Ref.' }, { text: 'Calculation' }, { text: 'Output' }, {}])).toBe(true);
  });

  test('a heading in the last tenth of the page moves on', () => {
    expect(pb({ ...head, startPosition: { verticalRatio: 0.93 } }, [ownText, { text: 'Ref.' }])).toBe(true);
  });

  test('a heading moves on when the room left is less than its band, the table head and the first row need', () => {
    const room = (ratio: number) => ({ headlineLevel: 1, id: 'section-3.4-keep-200', startPosition: { verticalRatio: ratio, pageInnerHeight: 700 } });
    const under = [ownText, { text: 'Ref.' }, { text: 'Longitudinal bars' }];
    expect(pb(room(0.75), under)).toBe(true); // 175 pt left, 200 needed
    expect(pb(room(0.7), under)).toBe(false); // 210 pt left
  });

  test('every calculation heading carries the room its first row needs', () => {
    const heads: { id?: string; table?: { body: { text?: string }[][] } }[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === 'object') {
        const o = n as { headlineLevel?: number; table?: { body: { text?: string }[][] }; id?: string };
        if (o.headlineLevel === 1 && /^3\.\d+ /.test(String(o.table?.body?.[0]?.[0]?.text))) heads.push(o);
        Object.values(o).forEach(walk);
      }
    };
    walk(def.content);
    expect(heads.length).toBe(r.groups.length);
    for (const h of heads) expect(Number(/-keep-(\d+)$/.exec(h.id ?? '')?.[1])).toBeGreaterThan(60);
  });

  test('other nodes never break', () => {
    expect(pb({ startPosition: { verticalRatio: 0.99 } }, [])).toBe(false);
  });
});

describe('professional report format', () => {
  const header = (p: number, n: number) => JSON.stringify((def.header as Fn)(p, n));

  test('the running header is the tool, the member and the project over a thin rule', () => {
    const h = header(4, 31);
    for (const s of ['EC2 RC Design Studio', 'calculation report, one-way slab, single span', 'Library annex', '"canvas"']) expect(h).toContain(s);
    expect(h).not.toContain('Checked by');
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
