// The pages before the calculation: cover, disclaimer, about the tool, contents and the list of figures.
import { columnBarMark, columnKind, columnLinkMark } from '../engine/column/design';
import type { Content } from 'pdfmake/interfaces';
import type { NdpProfile } from '../engine/ndp/types';
import { DOCS } from '../engine/report/docs';
import { fmt } from '../engine/report/format';
import type { BeamResult } from '../engine/beam/types';
import type { MemberResult } from '../engine/member';
import type { SlabResult } from '../engine/slab/types';
import { barLabel, isInnerLayer } from '../render/svg/section';

export const PAL = { ink: '#111111', grey: '#6b7280', green: '#15803d', greenBg: '#f0fdf4', red: '#dc2626', redBg: '#fef2f2', rule: '#e5e7eb', band: '#ecfdf3', bandInk: '#14532d', head: '#f3f4f6' };

/** Page width inside the margins (A4 595 pt less 2 × 42 pt). */
export const PAGE_W = 511;

/**
 * A section heading that appears in the contents and is never left alone at the foot of a page: a main section on a
 * tinted band with a green edge, a sub-section with a green edge only. The band is a one-cell table, so the keep-with-next
 * test (headlineLevel) is on the table and the contents entry (tocItem) on its text.
 */
export const heading = (text: string, level: 1 | 2, opts: { pageBreak?: boolean } = {}): Content => ({
  table: {
    widths: ['*'],
    body: [[{
      text,
      style: level === 1 ? 'h1' : 'h2',
      tocItem: true,
      tocStyle: level === 1 ? { bold: true } : { color: '#374151' },
      tocMargin: level === 1 ? [0, 8, 0, 0] : [16, 2, 0, 0],
      ...(level === 1 ? { fillColor: PAL.band, color: PAL.bandInk, margin: [12, 8, 10, 8] } : { margin: [9, 1, 4, 1] }),
    }]],
  },
  layout: {
    hLineWidth: () => 0,
    vLineWidth: (i: number) => (i === 0 ? (level === 1 ? 4 : 2.5) : 0),
    vLineColor: () => PAL.green,
    paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0,
  },
  margin: level === 1 ? [0, 0, 0, 14] : [0, 12, 0, 8],
  headlineLevel: 1,
  ...(opts.pageBreak ? { pageBreak: 'before' } : {}),
}) as Content;

const para = (text: string | Content[], extra: Record<string, unknown> = {}): Content => ({ text, margin: [0, 0, 0, 8], ...extra }) as Content;

const logoWidth = (svg: string, height: number) => {
  const vb = /viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/.exec(svg);
  return vb ? (height * Number(vb[1])) / Number(vb[2]) : height * 1.47;
};

const SHAPE_NAME: Record<BeamResult['input']['section']['shape'], string> = { rect: 'rectangular beam', T: 'T-beam', L: 'L-beam' };

/** The bar marks of a beam section: the tension bars, and the compression bars when the design uses them. */
export const beamBarMarks = (s: BeamResult['sections'][number]): string =>
  `${s.bars.n}H${s.bars.dia} ${s.face === 'bottom' ? 'B' : 'T'}${s.bars.layers === 2 ? ' (2 layers)' : ''}${s.comp.used ? ` + ${s.comp.n}H${s.comp.dia} ${s.face === 'bottom' ? 'T' : 'B'} (compression)` : ''}`;

/** The size of a member as plain text: h for a slab, web width × depth (and the flange) for a beam. */
export const memberSize = (r: MemberResult, short = false): string => {
  if (r.kind === 'column') return `${r.input.b} × ${r.input.h} mm${short ? '' : `, l = ${fmt(r.input.l / 1000, 2)} m`}`;
  if (r.kind !== 'beam') return `h = ${r.layout.h} mm`;
  const s = r.input.section;
  return `${s.bw} × ${s.h} mm${s.shape !== 'rect' && !short ? `, flange ${s.hf} mm thick` : ''}`;
};

export function kindLabel(r: MemberResult): string {
  if (r.kind === 'column') return columnKind(r.input);
  if (r.kind === 'beam') {
    const shape = SHAPE_NAME[r.input.section.shape];
    return r.input.kind === 'continuous' ? `Continuous ${shape}` : r.input.kind === 'cantilever' ? `Cantilever ${shape}` : `Single-span ${shape}`;
  }
  if (r.kind === 'two-way') return 'Two-way slab panel';
  const k = (r.input as { kind: string }).kind;
  return k === 'continuous' ? 'One-way continuous slab' : k === 'cantilever' ? 'Cantilever slab' : 'One-way slab, single span';
}

/** Cover: the tool, the report title, the member, whether it passes, and who, what and when. */
export function coverPage(r: MemberResult, meta: { project?: string; student?: string; date: string }, logoSvg: string, profile: NdpProfile): Content[] {
  const pass = r.status === 'pass';
  const governing = r.checks.reduce<SlabResult['checks'][number] | null>((g, c) => (!g || c.utilisation > g.utilisation ? c : g), null);
  const lines = r.kind === 'column'
    ? (r.layout.bars.n ? [`Bars: ${columnBarMark(r.layout)}`, `Links: ${columnLinkMark(r.layout)}`] : [])
    : r.kind === 'beam'
    ? r.sections.map((s) => `${s.name}: ${beamBarMarks(s)}`)
    : r.sections.map((s) => `${s.name}: ${barLabel(s, isInnerLayer(s, r.layout.h, r.layout.cnom) ? 2 : 1)}`);
  // the cover stays one page: a long schedule is listed in full in section 2.1
  const bars = (lines.length > 6 ? [...lines.slice(0, 5), `and ${lines.length - 5} more sections (see 2.1)`] : lines).join('\n') || '—';
  const row = (k: string, v: string): Content[] => [{ text: k, color: PAL.grey, fontSize: 10 }, { text: v, fontSize: 10.5 }];
  return [
    { canvas: [{ type: 'rect', x: -42, y: -60, w: 595, h: 8, color: '#22c55e' }] } as Content,
    { svg: logoSvg, height: 40, width: logoWidth(logoSvg, 40), margin: [0, 6, 0, 0] } as Content,
    { text: 'EC2 RC Design Studio', color: PAL.green, bold: true, fontSize: 12, margin: [0, 30, 0, 4] },
    { text: 'Calculation report', fontSize: 32, bold: true, lineHeight: 1.1 },
    { text: kindLabel(r), fontSize: 17, color: '#374151', margin: [0, 6, 0, 0] },
    { text: `Reinforced concrete design to EN 1992-1-1:2004, ${r.profileLabel}`, fontSize: 11, color: PAL.grey, margin: [0, 4, 0, 20] },
    {
      table: {
        widths: ['*'],
        body: [[{
          stack: [
            { text: pass ? 'All checks pass' : 'The design does not pass every check', bold: true, fontSize: 13, color: pass ? PAL.green : PAL.red },
            ...(governing ? [{ text: `Highest utilisation ${(governing.utilisation * 100).toFixed(1)} %: ${governing.title.replace(/\s*\([^)]*\)\s*$/, '')}`, fontSize: 10, color: '#374151' }] : []),
            ...(r.message ? [{ text: r.message, fontSize: 10, color: PAL.red }] : []),
          ],
          fillColor: pass ? PAL.greenBg : PAL.redBg,
          margin: [12, 10, 12, 10],
        }]],
      },
      layout: { hLineWidth: () => 0, vLineWidth: (i: number) => (i === 0 ? 4 : 0), vLineColor: () => (pass ? '#22c55e' : PAL.red) },
      margin: [0, 0, 0, 20],
    } as Content,
    {
      table: {
        widths: [130, '*'],
        body: [
          row('Project', meta.project || '—'),
          row('Prepared by', meta.student || '—'),
          row('Date', meta.date),
          row('Member', `${kindLabel(r)}, ${memberSize(r)}, ${r.input.concrete}`),
          row('National Annex', r.profileLabel),
          row('Basis of design', profile.en1990Label),
          row('Reinforcement', bars),
        ],
      },
      layout: { hLineWidth: (i: number, node: { table: { body: unknown[] } }) => (i === 0 || i === node.table.body.length ? 0 : 0.6), vLineWidth: () => 0, hLineColor: () => PAL.rule, paddingTop: () => 4, paddingBottom: () => 4 },
      lineHeight: 1.3,
    } as Content,
    { text: 'Document control', bold: true, fontSize: 10, color: '#374151', margin: [0, 14, 0, 5] },
    {
      table: {
        headerRows: 1,
        widths: [34, 66, '*', 100, 100],
        body: [
          ['Rev.', 'Date', 'Description', 'Prepared by', 'Checked by'].map((t) => ({ text: t, bold: true, fontSize: 8, color: PAL.grey, fillColor: PAL.head })),
          ['A', meta.date, 'First issue', meta.student || '—', ' '].map((t) => ({ text: t, fontSize: 9 })),
        ],
      },
      layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => '#d1d5db', vLineColor: () => '#d1d5db', paddingTop: () => 3, paddingBottom: () => 3 },
      lineHeight: 1.2,
    } as Content,
  ];
}

/** The cover's foot line, drawn as the cover page's footer. */
export const coverFooter = (): Content => ({
  margin: [42, 4, 42, 0],
  stack: [
    { text: 'Prepared with EC2 RC Design Studio, a free learning tool by Kasun Samarasinghe', fontSize: 9, color: PAL.grey, lineHeight: 1.3 },
    { text: 'kasunsamarasinghe.com/ec2-rc-design-guide.html', fontSize: 9, color: PAL.green, lineHeight: 1.3 },
  ],
}) as Content;

/** Disclaimer: what the report is for, who must check it, what it does not cover, and the standards' copyright. */
export function disclaimerPage(disclaimer: string, member: 'slab' | 'beam' | 'column' = 'slab'): Content[] {
  const li = (t: string) => ({ text: t, margin: [0, 0, 0, 4] });
  return [
    heading('Disclaimer', 1, { pageBreak: true }),
    { lineHeight: 1.35, stack: [
    para(disclaimer, { bold: true, fontSize: 11 }),
    para('This report was produced by EC2 RC Design Studio, a tool for learning reinforced concrete design to Eurocode 2. It sets out every step so that a student can follow, question and check the design. It does not replace the judgement of a qualified engineer.'),
    para('The results have not been reviewed by an engineer. Before any part of this design is used for a real structure, a qualified engineer must check the inputs, the assumptions and every result, and take responsibility for the design.'),
    { text: 'What the tool does not cover', style: 'h3' },
    {
      ul: [
        ...(member === 'column'
          ? [li('Circular and L-shaped columns, walls (a side more than 4 times the other), and shear from lateral loads.'),
            li('The frame analysis: the axial force and end moments are your design values. Loads applied between the column ends, global second order effects of the frame (5.8.3.3), and the nominal stiffness and general methods (5.8.6, 5.8.7).')]
          : member === 'beam'
          ? [li('Torsion, point loads, bent-up bars, curtailment of bars along the span, and deep beams (span less than 3 times the depth).')]
          : [li('Shear reinforcement and punching shear: slabs are checked for shear without shear reinforcement only.')]),
        ...(member === 'column' ? [] : [
          li('Deflection by calculation (EN 1992-1-1 7.4.3): deflection is checked by span/effective depth ratios.'),
          li('Crack widths by calculation (7.3.4): cracking is controlled by bar size or spacing (7.3.3).'),
        ]),
        li('Fire design (EN 1992-1-2): a cover for fire can be entered, but fire resistance is not checked.'),
        li(member === 'column' ? 'Prestressing, seismic design and openings.' : 'Prestressing, axial load, seismic design, openings and concentrated loads.'),
        li('Concrete above C50/60 and reinforcing steel outside 400 to 600 MPa.'),
      ],
      margin: [0, 0, 0, 8],
    } as Content,
    { text: 'Standards and National Annexes', style: 'h3' },
    para('The Eurocodes and their National Annexes are copyright of CEN and the national standards bodies (BSI, SLSI and others). The clause summaries in this tool are written in its own words and the equations are given as the tool applies them; read the published standards for the exact wording. The Sri Lanka and recommended values were checked against the published documents. Values entered as another National Annex are the responsibility of the person who entered them.'),
    { text: 'How the numbers are produced', style: 'h3' },
    para('Every value comes from the formulas shown in the calculation, evaluated in the browser. No artificial intelligence is used to produce or check any result.'),
    para('The tool and this report are provided as they are, without warranty of any kind. The author accepts no liability for any use made of them.', { color: PAL.grey }),
    ] } as Content,
  ];
}

/** About the tool: how the calculation is set out, the conventions, the methods and the editions used. */
export function aboutPage(r: MemberResult): Content[] {
  const li = (t: string) => ({ text: t, margin: [0, 0, 0, 4] });
  const method = r.kind === 'column'
    ? 'The column is designed as an isolated member from the design axial force and first order end moments of your frame analysis, separately in each principal direction. Geometric imperfections are added as an eccentricity (5.2); where the slenderness passes the limit of 5.8.3.1, the second order moment is found by the nominal curvature method (5.8.8); moments about both axes are then checked together (5.8.9).'
    : r.kind === 'beam'
    ? 'The beam is analysed as a continuous beam by the stiffness method (linear elastic, uniform stiffness), under every load arrangement the National Annex requires; the design moments and shears are the envelopes of all cases. Spans with a flange in compression use the effective flange width of 5.3.2.1; supports, where the flange is in tension, use the web.'
    : r.kind === 'two-way'
    ? 'The panel is analysed as a linear elastic plate (finite elements, Poisson\'s ratio 0.2); the bars are designed for the Wood–Armer moments, which add the twisting moment to the bending moments.'
    : 'The slab is analysed as a 1 m wide strip by the stiffness method (linear elastic, uniform stiffness), under every load arrangement the National Annex requires; the design moments and shears are the envelopes of all cases.';
  return [
    heading('About this tool', 1, { pageBreak: true }),
    // the text pages use a slightly closer line spacing so each stays on one page
    { lineHeight: 1.35, stack: [
    para('EC2 RC Design Studio designs reinforced concrete members to Eurocode 2 and writes the calculation out in full, the way it would be set out in an examination answer or a design office calculation. It was built by Kasun Samarasinghe, structural engineer, as a free learning resource.'),
    { text: 'How to read the calculation', style: 'h3' },
    {
      ul: [
        li('Ref. (left column): the clause, table, figure or expression of the standard that the step uses.'),
        li('Calculation (middle): the formula, then the numbers put in, then the value, with one relation on each line and the equals signs lined up. Combined expressions are worked out term by term before the larger or smaller is taken.'),
        li('Output (right): the value carried forward, and PASS or FAIL for every check.'),
        li('Sketches before a set of steps show where the numbers come from: the loading, the effective span, the moment and shear diagrams, the stress block and the reinforcement.'),
      ],
      margin: [0, 0, 0, 8],
    } as Content,
    { text: 'Units and conventions', style: 'h3' },
    {
      ul: [
        ...(r.kind === 'column'
          ? [li('Lengths in mm, forces in kN, moments in kNm and stresses in MPa (N/mm²), for the whole column.'),
            li('Axes as EN 1992-1-1 Figure 5.8: h lies along y and b along z, so a moment about z bends the column across h. End moments have the same sign when they give tension on the same side. Bars are described as number, H (high-yield) and diameter; links as H diameter @ spacing.')]
          : r.kind === 'beam'
          ? [li('Lengths in mm, loads in kN per metre run, forces in kN, moments in kNm and stresses in MPa (N/mm²), for the whole beam.'),
            li('Sagging moments are positive and plotted below the axis, on the tension side. Bars are described as number, H (high-yield) and diameter, with B for bottom and T for top; links as H diameter @ spacing with the number of legs.')]
          : [li('Lengths in mm, forces in kN, moments in kNm and stresses in MPa (N/mm²), all per metre width of slab unless stated.'),
            li('Sagging moments are positive and plotted below the axis, on the tension side. Bars are described as H (high-yield) diameter @ spacing, with B for bottom, T for top and 1 for the outer layer.')]),
        li('NDP marks a Nationally Determined Parameter, with the National Annex row it comes from.'),
      ],
      margin: [0, 0, 0, 8],
    } as Content,
    { text: 'Method', style: 'h3' },
    para(method),
    para(r.kind === 'column'
      ? 'Each direction is checked by strain compatibility (6.1): plane sections, the rectangular stress block of 3.1.7, steel at E_s·ε up to f_yd, and the strain limits of Figure 6.1, giving the moment resistance at N_Ed and the interaction diagram. Cover follows section 4; bar sizes, steel limits, links and ties section 9.5; laps section 8.7.'
      : r.kind === 'beam'
      ? 'Sections are designed with the rectangular stress block of EN 1992-1-1 3.1.7, in the flange or the web, with compression steel where x/d would pass the ductility limit, and checked for yielding of the steel. Links are designed by the variable strut inclination method of 6.2.3. Cover follows section 4, minimum and maximum steel, links and detailing section 9, cracking 7.3 and deflection 7.4.2.'
      : 'Sections are designed with the rectangular stress block of EN 1992-1-1 3.1.7 and checked for the ductility limit on x/d and for yielding of the steel. Cover follows section 4, minimum and maximum steel and spacing section 9, shear 6.2.2, cracking 7.3 and deflection 7.4.2.'),
    { text: 'Editions used', style: 'h3' },
    { ul: r.docs.map((d) => li(DOCS[d].full)), margin: [0, 0, 0, 8] } as Content,
    ] } as Content,
  ];
}

/** The contents (every numbered heading) and the list of figures, each on its own page. */
export function contentsPages(): Content[] {
  return [
    {
      stack: [{ toc: { title: { text: 'Contents', style: 'h1' }, numberStyle: { bold: true } } }],
      // a closer line spacing keeps the contents of a long calculation on one page
      lineHeight: 1.3,
      pageBreak: 'before',
    } as Content,
    {
      stack: [{ toc: { id: 'figures', title: { text: 'List of figures', style: 'h1' } } }],
      pageBreak: 'before',
    } as Content,
  ];
}
