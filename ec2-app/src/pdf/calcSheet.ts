// The A4 calculation report as a pdfmake document: cover, disclaimer, about the tool, contents, list of figures, input data
// with the 3D view, results summary, every calculation step (vector equations, numbered sketches) and references.
import type { Content, ContentTable, TDocumentDefinitions } from 'pdfmake/interfaces';
import { imposedLabel } from '../engine/actions/imposed';
import { EXPOSURE_LABELS } from '../engine/durability/cover';
import { resolveProfile } from '../engine/ndp';
import { DOCS, refText } from '../engine/report/docs';
import { fmt } from '../engine/report/format';
import type { Quantity, Status, Step, StepGroup } from '../engine/report/types';
import type { BeamResult } from '../engine/beam/types';
import { columnBarMark, columnKind, columnLinkMark } from '../engine/column/design';
import { fig57Label } from '../engine/column/slenderness';
import type { AxisRestraint, ColumnResult } from '../engine/column/types';
import type { MemberResult } from '../engine/member';
import type { OneWaySlabInput, TwoWaySlabInput } from '../engine/slab/types';
import { barLabel, isInnerLayer } from '../render/svg/section';
import { groupFigures, placeFigures, type GroupFigure, type Placed } from '../render/figures';
import { richParts } from '../render/richText';
import { workingTex } from '../render/working';
import { utilisationSvg } from '../render/svg/utilisation';
import { aboutPage, beamBarMarks, contentsPages, coverFooter, coverPage, disclaimerPage, heading, kindLabel, PAGE_W } from './frontMatter';

export const DISCLAIMER = 'Educational tool for learning Eurocode 2 design. Results must be checked by a qualified engineer before use in any real project.';

export interface PdfMeta { student?: string; project?: string; date: string }
export interface PdfAssets { logoSvg: string; snapshotPng?: string; tex: (s: string, display: boolean) => string }

const COL = { ref: 74, out: 112 };
const CALC_W = PAGE_W - COL.ref - COL.out - 16; // less cell padding
const EX_PT = 4.3; // MathJax ex at 10 pt text
const INK = '#111111';
const GREY = '#6b7280';
const GREEN_INK = '#15803d';
const RULE = '#e5e7eb';
const HEAD_FILL = '#f3f4f6';
const STATUS: Record<Status, { text: string; color: string; bg: string }> = {
  pass: { text: 'PASS', color: GREEN_INK, bg: '#dcfce7' },
  fail: { text: 'FAIL', color: '#b91c1c', bg: '#fee2e2' },
  warn: { text: 'CHECK', color: '#b45309', bg: '#fef3c7' },
  info: { text: '', color: GREY, bg: '#ffffff' },
};

/** PASS / FAIL / CHECK as a small tag: bold text on a tinted background. */
const tag = (s: Status, extra: Record<string, unknown> = {}): Content => ({ text: ` ${STATUS[s].text} `, bold: true, color: STATUS[s].color, background: STATUS[s].bg, fontSize: 8, ...extra }) as Content;

/** Engineering shorthand (A_s,req, σ_s) as pdfmake text runs with proper subscripts. */
const rich = (text: string): Content[] => richParts(text).map((p) => (p.sub ? { text: p.text, sub: true } : p.italic ? { text: p.text, italics: true } : { text: p.text })) as Content[];

const valueText = (q: Quantity) => `${fmt(q.value, q.digits)}${q.unit ? ` ${q.unit}` : ''}`;

export function pdfFileName(meta: { project?: string; date: string }, member: 'slab' | 'beam' | 'column' = 'slab'): string {
  const slug = (meta.project ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `EC2-${member.charAt(0).toUpperCase()}${member.slice(1)}-${slug || 'design'}-${meta.date}.pdf`;
}

const memberOf = (r: MemberResult): 'slab' | 'beam' | 'column' => (r.kind === 'beam' || r.kind === 'column' ? r.kind : 'slab');

/** MathJax SVG sized in pt (pdfmake reads "12.3ex" as 12.3 pt), shrunk to fit maxWidth. */
function eq(tex: (s: string, d: boolean) => string, s: string, display: boolean, maxWidth: number, scale = 1): Content {
  const svg = tex(s, display);
  const ex = (attr: string) => Number(new RegExp(`${attr}="([\\d.]+)ex"`).exec(svg)?.[1] ?? 0);
  let w = ex('width') * EX_PT * scale;
  let h = ex('height') * EX_PT * scale;
  if (w > maxWidth) { h *= maxWidth / w; w = maxWidth; }
  return { svg, width: Math.max(w, 1), height: Math.max(h, 1), margin: display ? [0, 2, 0, 2] : [0, 0, 0, 0], ...(display ? { alignment: 'center' } : {}) } as Content;
}

/** Roboto's space advance, in em: pdfmake's SVG renderer inserts one at every <tspan> boundary. */
const TSPAN_GAP = 0.2476;

/**
 * A drawing for the PDF: text set in Roboto (the font the PDF embeds). pdfmake's SVG renderer treats every tspan boundary as
 * a space; where the next run does not start with one, a negative dx takes it back, so subscripts sit against their symbol.
 */
export const pdfSvg = (svg: string) =>
  svg
    .replace(/font-family="[^"]*"/g, 'font-family="Roboto"')
    .replace(/<text([^>]*)>([\s\S]*?)<\/text>/g, (_m, attrs: string, inner: string) => {
      const size = Number(/font-size="([\d.]+)"/.exec(attrs)?.[1] ?? 13);
      let first = true;
      // the inserted space stands in for a real one where the run starts with a space; elsewhere it is taken back
      const runs = inner.replace(/<tspan([^>]*)>(\s?)/g, (t, at: string, lead: string) => {
        if (first || lead) { first = false; return t; }
        return `<tspan dx="${(-TSPAN_GAP * size).toFixed(2)}"${at}>`;
      });
      return `<text${attrs}>${runs}</text>`;
    });

/** Numbers the figures in order and lists each in the list of figures. */
class Figures {
  private n = 0;
  title(t: string): Content {
    this.n += 1;
    return { text: `Figure ${this.n}: ${t}`, tocItem: 'figures', bold: true, fontSize: 9.5, margin: [0, 2, 0, 3] } as Content;
  }
}

/** A sketch across the full width of a group's table, after the step it illustrates. */
const figureRow = (f: GroupFigure, figs: Figures): Content[] => [
  {
    colSpan: 3,
    unbreakable: true,
    stack: [
      figs.title(f.title),
      { svg: pdfSvg(f.svg), width: 440, alignment: 'center' },
      { text: rich(f.caption), fontSize: 8, color: GREY, margin: [0, 3, 0, 2], lineHeight: 1.3 },
    ],
  } as Content,
  {} as Content,
  {} as Content,
];

/** A figure on the page (not in a calculation table), kept with its title and caption. */
const figureBlock = (figs: Figures, title: string, body: Content, caption?: string): Content => ({
  stack: [figs.title(title), body, ...(caption ? [{ text: rich(caption), fontSize: 8, color: GREY, margin: [0, 4, 0, 0], lineHeight: 1.3 }] : [])],
  unbreakable: true,
  margin: [0, 6, 0, 12],
}) as Content;

/** An SVG as an auto-width column: pdfmake reads `width` as both the column and the SVG width, so the SVG goes in a stack. */
const inlineCol = (node: Content): Content => ({ width: 'auto', stack: [node] }) as Content;

const logoWidth = (svg: string, height: number) => {
  const vb = /viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/.exec(svg);
  return vb ? (height * Number(vb[1])) / Number(vb[2]) : height * 1.47;
};

type Rows = [string, string][];

const END_NAME = { pin: 'pinned', fixed: 'fixed', free: 'free' } as const;

/** A beam's inputs, grouped as its input panel groups them. */
function beamInputSections(r: BeamResult): { title: string; rows: Rows }[] {
  const i = r.input;
  const s = i.section;
  const geometry: Rows = [
    ['Beam type', { single: 'Single span', continuous: 'Continuous', cantilever: 'Cantilever' }[i.kind]],
    ['Section', { rect: 'Rectangular', T: 'T-beam', L: 'L-beam' }[s.shape]],
    ['Web width b_w', `${s.bw} mm`],
    ['Overall depth h', `${s.h} mm`],
  ];
  if (s.shape !== 'rect') geometry.push(['Flange thickness h_f', `${s.hf} mm`], [s.shape === 'T' ? 'Flange outstand b_1 (each side)' : 'Flange outstand b_1', `${s.b1} mm`]);
  geometry.push(['Clear spans l_n', `${i.clearSpans.join(', ')} mm`], ['Support widths t', `${i.supportWidths.join(', ')} mm`],
    ['End supports (left / right)', `${END_NAME[i.ends.left]} / ${END_NAME[i.ends.right]}`]);
  if (i.endFixityNotModelled) geometry.push(['Pinned ends cast into supports', 'yes (9.2.1.2(1))']);
  const options: Rows = [];
  if (i.kind === 'continuous') {
    if (r.profileLabel.startsWith('Sri Lanka')) options.push(['Load arrangement (Sri Lanka NA)', `option (${i.slOption === 'a' ? 'a' : 'b'})`]);
    options.push(['Redistribution δ', i.delta !== undefined ? fmt(i.delta, 2) : 'none']);
  }
  const b = i.bars;
  options.push(
    ['Bars and links', b.mode === 'auto'
      ? 'chosen by the tool (fewest bars within 5 % of the lightest arrangement that fits and passes)'
      : `bottom ${b.bottom.n}H${b.bottom.dia}, top ${b.top.n}H${b.top.dia}, links H${b.link.dia} @ ${b.link.spacing}, ${b.link.legs} legs`],
    ['Brittle partitions', i.brittlePartitions ? 'yes' : 'no'], ['Relative humidity RH', `${i.creep.RH} %`], ['Age at first loading t₀', `${i.creep.t0} days`],
  );
  return [
    { title: 'Member and geometry', rows: geometry },
    {
      title: 'Materials and durability',
      rows: [
        ['Concrete', i.concrete], ['Steel f_yk', `${i.fyk} MPa`], ['Exposure class', EXPOSURE_LABELS[i.exposure]], ['Design working life', `${i.workingLife} years`],
        ['Special quality control', i.qualityControl ? 'yes' : 'no'], ['Cover for fire', i.fireCover !== undefined ? `${i.fireCover} mm` : 'not given'], ['Maximum aggregate d_g', `${i.aggregate} mm`],
      ],
    },
    {
      title: 'Loads and combinations',
      rows: [
        ['Superimposed dead load g_k', `${fmt(i.loads.superimposedG, 2)} kN/m`], ['Use category', imposedLabel(i.loads.category)], ['Imposed load q_k', `${fmt(i.loads.qk, 2)} kN/m`],
        ['Wind load w_k', i.loads.wk ? `${fmt(i.loads.wk, 2)} kN/m` : 'none'],
        ['ULS combination', i.expression === '6.10' ? 'Expression 6.10' : 'Less favourable of 6.10a and 6.10b'],
      ],
    },
    { title: 'Analysis and design options', rows: options },
  ];
}

/** How a column direction is restrained, in words. */
const restraintText = (x: AxisRestraint): string =>
  x.mode === 'k' ? `${x.braced ? 'braced' : 'unbraced'}, k₁ = ${fmt(x.k1, 2)}, k₂ = ${fmt(x.k2, 2)}` : `Figure 5.7 ${fig57Label(x.case)}`;

/** A column's inputs, grouped as its input panel groups them. */
function columnInputSections(r: ColumnResult): { title: string; rows: Rows }[] {
  const i = r.input;
  const b = i.bars;
  return [
    {
      title: 'Member and geometry',
      rows: [
        ['Member', columnKind(i)], ['Width b', `${i.b} mm`], ['Depth h', `${i.h} mm`], ['Clear height l', `${i.l} mm`],
        ['Restraint about z (across h)', restraintText(i.restraint.z)], ['Restraint about y (across b)', restraintText(i.restraint.y)],
      ],
    },
    {
      title: 'Materials and durability',
      rows: [
        ['Concrete', i.concrete], ['Steel f_yk', `${i.fyk} MPa`], ['Exposure class', EXPOSURE_LABELS[i.exposure]], ['Design working life', `${i.workingLife} years`],
        ['Special quality control', i.qualityControl ? 'yes' : 'no'], ['Cover for fire', i.fireCover !== undefined ? `${i.fireCover} mm` : 'not given'], ['Maximum aggregate d_g', `${i.aggregate} mm`],
      ],
    },
    i.loading?.mode === 'characteristic'
      ? (() => {
          const L = i.loading;
          const pair = (x: number, y: number) => `${fmt(x, 1)} / ${fmt(y, 1)} kNm`;
          return {
            title: 'Actions',
            rows: [
              ['Actions', `characteristic loads, combined by the tool (Expression ${L.expression === '6.10' ? '6.10' : '6.10a/6.10b'})`],
              ['Permanent axial load G_k', `${fmt(L.Gk, 0)} kN`],
              ['Self-weight of the column', L.selfWeight ? 'included (25 kN/m³)' : 'not included'],
              ['Imposed axial load Q_k', `${fmt(L.Qk, 0)} kN`],
              ['Use category', imposedLabel(L.category)],
              ['End moments about z from G (top / bottom)', pair(L.moments.z.gTop, L.moments.z.gBottom)],
              ['End moments about z from Q (top / bottom)', pair(L.moments.z.qTop, L.moments.z.qBottom)],
              ['End moments about y from G (top / bottom)', pair(L.moments.y.gTop, L.moments.y.gBottom)],
              ['End moments about y from Q (top / bottom)', pair(L.moments.y.qTop, L.moments.y.qBottom)],
            ] as Rows,
          };
        })()
      : {
          title: 'Design actions',
          rows: [
            ['Axial force N_Ed', `${fmt(i.NEd, 0)} kN`],
            ['End moments about z (top / bottom)', `${fmt(i.moments.z.top, 1)} / ${fmt(i.moments.z.bottom, 1)} kNm`],
            ['End moments about y (top / bottom)', `${fmt(i.moments.y.top, 1)} / ${fmt(i.moments.y.bottom, 1)} kNm`],
            ['M_0Eqp/M_0Ed', fmt(i.qpRatio, 2)],
          ] as Rows,
        },
    {
      title: 'Analysis and design options',
      rows: [
        ['Method', 'Nominal curvature (5.8.8), section by strain compatibility (6.1)'],
        ['Bars and links', b.mode === 'auto' ? 'chosen by the tool (lightest arrangement that passes)' : `${2 * b.nb + 2 * b.nh - 4}H${b.dia} (${b.nb} per b-face, ${b.nh} per h-face), links H${b.link.dia} @ ${b.link.spacing}`],
        ['Relative humidity RH', `${i.creep.RH} %`], ['Age at first loading t₀', `${i.creep.t0} days`],
      ],
    },
  ];
}

/** The inputs, grouped as the input panel groups them. */
function inputSections(r: MemberResult): { title: string; rows: Rows }[] {
  if (r.kind === 'beam') return beamInputSections(r);
  if (r.kind === 'column') return columnInputSections(r);
  const i = r.input;
  const geometry: Rows = [];
  const options: Rows = [];
  if (r.kind === 'two-way') {
    const t = i as TwoWaySlabInput;
    geometry.push(['Slab type', 'Two-way panel'], ['Thickness h', `${t.h} mm`], ['Clear spans l_x × l_y', `${t.lxClear} × ${t.lyClear} mm`], ['Support width t', `${t.supportWidth} mm`],
      ['Edges (left, right, bottom, top)', [t.edges.left, t.edges.right, t.edges.bottom, t.edges.top].join(', ')]);
  } else {
    const o = i as OneWaySlabInput;
    const kind = { single: 'One-way, single span', continuous: 'One-way, continuous', cantilever: 'Cantilever' }[o.kind];
    geometry.push(['Slab type', kind], ['Thickness h', `${o.h} mm`], ['Clear spans l_n', `${o.clearSpans.join(', ')} mm`], ['Support widths t', `${o.supportWidths.join(', ')} mm`],
      ['End supports (left / right)', `${o.ends.left} / ${o.ends.right}`]);
    if (o.endFixityNotModelled) geometry.push(['Pinned ends cast into supports', 'yes (9.3.1.2(2))']);
    if (o.kind === 'continuous') {
      if (o.na === 'sri-lanka') options.push(['Load arrangement (Sri Lanka NA)', o.slOption ? `option (${o.slOption})` : '(c) when allowed, otherwise (b)'], ['Slab width across the spans', `${o.slabWidth} mm`]);
      options.push(['Redistribution δ', o.delta !== undefined ? fmt(o.delta, 2) : 'none']);
    }
  }
  options.push(
    ['Bars', i.bars.mode === 'auto' ? 'chosen by the tool (lightest arrangement that passes)' : `bottom H${i.bars.dia} @ ${i.bars.spacing}, top H${i.bars.topDia} @ ${i.bars.topSpacing}`],
    ['Brittle partitions', i.brittlePartitions ? 'yes' : 'no'], ['Relative humidity RH', `${i.creep.RH} %`], ['Age at first loading t₀', `${i.creep.t0} days`],
  );
  return [
    { title: 'Member and geometry', rows: geometry },
    {
      title: 'Materials and durability',
      rows: [
        ['Concrete', i.concrete], ['Steel f_yk', `${i.fyk} MPa`], ['Exposure class', EXPOSURE_LABELS[i.exposure]], ['Design working life', `${i.workingLife} years`],
        ['Special quality control', i.qualityControl ? 'yes' : 'no'], ['Cover for fire', i.fireCover !== undefined ? `${i.fireCover} mm` : 'not given'], ['Maximum aggregate d_g', `${i.aggregate} mm`],
      ],
    },
    {
      title: 'Loads and combinations',
      rows: [
        ['Superimposed dead load g_k', `${fmt(i.loads.superimposedG, 2)} kN/m²`], ['Use category', imposedLabel(i.loads.category)], ['Imposed load q_k', `${fmt(i.loads.qk, 2)} kN/m²`],
        ['Movable partitions', i.loads.partitions ? `${fmt(i.loads.partitions, 1)} kN/m²` : 'none'], ['Wind pressure w_k', i.loads.wk ? `${fmt(i.loads.wk, 2)} kN/m²` : 'none'],
        ['ULS combination', i.expression === '6.10' ? 'Expression 6.10' : 'Less favourable of 6.10a and 6.10b'],
      ],
    },
    { title: 'Analysis and design options', rows: options },
  ];
}

const keyValueTable = (rows: Rows, keyWidth = 190): ContentTable => ({
  // light banding on alternate rows, as in a printed schedule
  table: { widths: [keyWidth, '*'], body: rows.map(([k, v], i) => [{ text: rich(k), color: GREY, fillColor: i % 2 ? '#ffffff' : '#f9fafb' }, { text: rich(v), fillColor: i % 2 ? '#ffffff' : '#f9fafb' }]) },
  layout: { hLineWidth: (i: number, node: ContentTable) => (i === 0 || i === node.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => RULE, paddingTop: () => 3, paddingBottom: () => 3 },
  fontSize: 9.5,
  margin: [0, 0, 0, 4],
});

function quantityCell(tex: PdfAssets['tex'], q: Quantity, maxWidth: number, right = false): Content {
  const cols = [inlineCol(eq(tex, q.symbol, false, maxWidth * 0.5)), { text: ` = ${valueText(q)}`, width: 'auto', margin: [1, 0, 0, 0] } as Content];
  return { columns: right ? [{ text: '', width: '*' }, ...cols] : cols, columnGap: 0 } as Content;
}

function stepRow(s: Step, tex: PdfAssets['tex']): Content[] {
  const calc: Content[] = [{ text: rich(s.title), bold: true, margin: [0, 0, 0, 2] }];
  const working = workingTex(s);
  if (working) calc.push(eq(tex, working, true, CALC_W, 0.95));
  if (s.ndp)
    calc.push({ columns: [{ text: `NDP — ${s.ndp.source}: `, width: 'auto' }, inlineCol(eq(tex, s.ndp.symbol, false, 80)), { text: [{ text: ' = ' }, ...rich(s.ndp.value)], width: 'auto' }], columnGap: 0, fontSize: 8, color: GREEN_INK, margin: [0, 2, 0, 2] } as Content);
  if (s.note) calc.push({ text: rich(s.note), fontSize: 8.5, color: '#374151', margin: [0, 2, 0, 0], lineHeight: 1.35 });
  const status = s.status ? STATUS[s.status] : null;
  const out: Content[] = [];
  if (s.result) out.push(quantityCell(tex, s.result, COL.out - 8, true));
  if (s.status && status?.text) out.push(tag(s.status, { alignment: 'right', margin: [0, 3, 0, 0] }));
  return [
    { stack: s.refs.map((ref) => ({ text: refText(ref) })), fontSize: 7.5, color: GREEN_INK, lineHeight: 1.25 },
    { stack: calc },
    { stack: out },
  ];
}

/** An estimate of a calculation row's height (pt): the title, the working as typeset, the NDP line and the note. */
function rowHeight(item: Placed, tex: PdfAssets['tex']): number {
  if (item.kind === 'figure') {
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(item.figure.svg);
    return (vb ? (440 * Number(vb[2])) / Number(vb[1]) : 250) + 40 + Math.ceil(item.figure.caption.length / 100) * 11;
  }
  const s = item.step;
  let h = 8 + Math.ceil(s.title.length / 55) * 14;
  const w = workingTex(s);
  if (w) h += Number((eq(tex, w, true, CALC_W, 0.95) as { height?: number }).height ?? 20);
  if (s.ndp) h += 14;
  if (s.note) h += Math.ceil(s.note.length / 75) * 12 + 2;
  return Math.max(h, s.status ? 34 : 20);
}

/** One calculation section: its numbered heading (in the contents), then the Ref. | Calculation | Output table. */
function groupBlock(g: StepGroup, number: string, tex: PdfAssets['tex'], figs: Figures, figures: GroupFigure[] = []): Content[] {
  const head = ['Ref.', 'Calculation', 'Output'].map((t, k) => ({ text: t, bold: true, fontSize: 8, color: '#374151', fillColor: HEAD_FILL, alignment: k === 2 ? 'right' : 'left' }));
  const items = placeFigures(g.steps, figures);
  // the band (with its margins), the table head and the first row must fit under the heading
  const keepSpace = 40 + 22 + (items[0] ? rowHeight(items[0], tex) : 0) + 12;
  return [
    { ...(heading(`${number} ${richPlain(g.title)}`, 2) as object), id: `section-${number}-keep-${Math.round(keepSpace)}` } as Content,
    {
      table: { widths: [COL.ref, '*', COL.out], headerRows: 1, keepWithHeaderRows: 1, dontBreakRows: true, body: [head, ...items.map((item) => (item.kind === 'step' ? stepRow(item.step, tex) : figureRow(item.figure, figs)))] },
      layout: {
        hLineWidth: (i: number) => (i === 0 ? 0 : i === 1 ? 0.8 : 0.5),
        vLineWidth: (i: number, node: ContentTable) => (i === 0 || i === node.table.widths!.length ? 0 : 0.5),
        hLineColor: (i: number) => (i === 1 ? INK : RULE),
        vLineColor: (i: number) => (i === 1 ? '#bfe9cf' : RULE),
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
      fontSize: 9,
      margin: [0, 0, 0, 10],
    } as Content,
  ];
}

/** A node pdfmake lists after a heading on its page. */
interface PageNode { text?: unknown; style?: unknown; tocItem?: unknown; svg?: unknown; image?: unknown }
const TABLE_HEAD = new Set(['Ref.', 'Calculation', 'Output']);
/** Text, a drawing or a picture, other than a heading's own text and the calculation table's head row. */
const isContent = (n: PageNode): boolean =>
  typeof n.text === 'string' ? !n.tocItem && n.style !== 'h1' && n.style !== 'h2' && !TABLE_HEAD.has(n.text) : Array.isArray(n.text) || !!n.svg || !!n.image;

/** Engineering shorthand as plain text for a heading (the contents list cannot hold subscripts): "l_x" → "lx". */
const richPlain = (t: string) => richParts(t).map((p) => p.text).join('');

export function buildDocDefinition(r: MemberResult, meta: PdfMeta, assets: PdfAssets): TDocumentDefinitions {
  const { tex } = assets;
  const profile = resolveProfile(r.input);
  const figs = new Figures();
  const content: Content[] = [];

  // front matter
  content.push(...coverPage(r, meta, assets.logoSvg, profile), ...disclaimerPage(DISCLAIMER, memberOf(r)), ...aboutPage(r), ...contentsPages());

  // 1 input data, ending with the 3D view
  content.push(heading('1 Input data', 1, { pageBreak: true }));
  inputSections(r).forEach((s, k) => content.push(heading(`1.${k + 1} ${s.title}`, 2), keyValueTable(s.rows)));
  const naRows: Rows = [['National Annex', r.profileLabel], ['Basis of design', profile.en1990Label]];
  if (r.input.na === 'custom') naRows.push(['Values used', 'listed in section 3.1']);
  content.push(heading('1.5 National Annex', 2), keyValueTable(naRows));
  content.push(heading('1.6 3D view of the design', 2));
  content.push(assets.snapshotPng
    ? figureBlock(figs, '3D view of the design', { image: assets.snapshotPng, width: PAGE_W, margin: [0, 2, 0, 0] } as Content,
      r.kind === 'column'
        ? 'The column between the floors and the reinforcement as designed, with the concrete drawn see-through. Column bars dark grey, the starter bars lapped at the bottom green, links and cross-ties grey.'
        : r.kind === 'beam'
        ? 'The beam, its supports and the reinforcement as designed, with the concrete drawn see-through. Bottom bars dark grey, top bars over the supports green, full-length top bars dark green, links grey.'
        : 'The slab, its supports and the reinforcement as designed, with the concrete drawn see-through. Bottom bars dark grey, top bars green, corner bars orange.')
    : { text: '3D view not available: this browser could not draw it (WebGL is turned off or not supported).', color: GREY, fontSize: 9.5 });

  // 2 results summary
  content.push(heading('2 Results summary', 1, { pageBreak: true }));
  {
    // the answer first, in a box: whether the design passes and the check that governs
    const pass = r.status === 'pass';
    const gov = r.checks.reduce<(typeof r.checks)[number] | null>((g, c) => (!g || c.utilisation > g.utilisation ? c : g), null);
    content.push({
      table: {
        widths: ['*'],
        body: [[{
          stack: [
            { text: pass ? 'All checks pass.' : 'The design does not pass every check.', bold: true, fontSize: 11.5, color: pass ? GREEN_INK : '#b91c1c' },
            ...(gov ? [{ text: rich(`Highest utilisation ${(gov.utilisation * 100).toFixed(1)} %: ${gov.title.replace(/\s*\([^)]*\)\s*$/, '')}.`), fontSize: 9.5, color: '#374151' }] : []),
            ...(r.message && !pass ? [{ text: rich(r.message), fontSize: 9.5, color: '#b91c1c' }] : []),
          ],
          fillColor: pass ? '#f0fdf4' : '#fef2f2',
          margin: [10, 7, 10, 7],
        }]],
      },
      layout: { hLineWidth: () => 0, vLineWidth: (i: number) => (i === 0 ? 4 : 0), vLineColor: () => (pass ? '#22c55e' : '#dc2626') },
      margin: [0, 0, 0, 10],
    } as Content);
  }
  if (r.kind === 'column' && r.axes) {
    const a = r.axes;
    content.push(heading('2.1 Reinforcement', 2));
    content.push({
      table: {
        widths: ['*', 70, 70, 70, 70], headerRows: 1,
        body: [
          ['Direction', 'M_Ed (kNm)', 'M_Rd (kNm)', 'A_s,req', 'A_s,prov'].map((t, k) => ({ text: rich(t), bold: true, fontSize: 8.5, color: '#374151', fillColor: HEAD_FILL, alignment: k >= 1 ? 'right' : 'left' })),
          ...(['z', 'y'] as const).map((ax) => [
            { text: `About ${ax}${a[ax].slender ? ' (slender)' : ''}` },
            { text: fmt(a[ax].MEd / 1e6, 1), alignment: 'right' },
            { text: fmt(a[ax].MRd / 1e6, 1), alignment: 'right' },
            { text: a[ax].AsReq === null ? '—' : fmt(a[ax].AsReq!, 0), alignment: 'right' },
            { text: fmt(r.layout.bars.AsProv, 0), alignment: 'right', bold: true },
          ]),
        ],
      },
      layout: { hLineWidth: (i: number) => (i === 1 ? 0.8 : i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: (i: number) => (i === 1 ? INK : RULE), paddingTop: () => 3, paddingBottom: () => 3 },
      fontSize: 9.5,
    } as Content);
    content.push({
      text: rich(`Bars: ${columnBarMark(r.layout)}. Links: ${columnLinkMark(r.layout)}. Lap at the bottom ${fmt(r.layout.lap, 0)} mm. Areas in mm². Cover to the links c_nom = ${fmt(r.layout.cnom, 0)} mm.`),
      fontSize: 8.5, color: GREY, margin: [0, 4, 0, 4],
    });
  }
  if (r.kind !== 'column' && r.sections.length) {
    content.push(heading('2.1 Reinforcement', 2));
    content.push({
      table: {
        widths: ['*', 110, 50, 70, 70], headerRows: 1,
        body: [
          ['Where', 'Bars', 'd (mm)', 'A_s,req', 'A_s,prov'].map((t, k) => ({ text: rich(t), bold: true, fontSize: 8.5, color: '#374151', fillColor: HEAD_FILL, alignment: k >= 2 ? 'right' : 'left' })),
          ...(r.kind === 'beam' ? r.sections.map((s) => ({ s, bars: beamBarMarks(s) })) : r.sections.map((s) => ({ s, bars: barLabel(s, isInnerLayer(s, r.layout.h, r.layout.cnom) ? 2 : 1) }))).map(({ s, bars }) => [
            { text: s.name },
            { text: bars, bold: true },
            { text: fmt(s.d, 0), alignment: 'right' },
            { text: fmt(s.AsReq, 1), alignment: 'right' },
            { text: fmt(s.AsProv, 1), alignment: 'right' },
          ]),
        ],
      },
      layout: { hLineWidth: (i: number) => (i === 1 ? 0.8 : i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: (i: number) => (i === 1 ? INK : RULE), paddingTop: () => 3, paddingBottom: () => 3 },
      fontSize: 9.5,
    } as Content);
    content.push({
      text: rich(r.kind === 'beam'
        ? `Links: ${r.layout.links.map((l, k) => `${r.layout.links.length > 1 ? `span ${k + 1} ` : ''}H${l.dia} @ ${l.spacing}, ${l.legs} legs`).join('; ')}. Top bars over the full length: ${r.layout.topFull.n}H${r.layout.topFull.dia}. Areas in mm². B = bottom, T = top. Cover to the links c_nom = ${fmt(r.layout.cnom, 0)} mm.`
        : `Areas in mm² per metre width. B = bottom, T = top; 1 is the outer layer. Nominal cover c_nom = ${r.layout.cnom} mm.`),
      fontSize: 8.5, color: GREY, margin: [0, 4, 0, 4],
    });
  }
  content.push(heading('2.2 Checks', 2));
  if (r.checks.length === 0) content.push({ text: r.message ?? 'No checks were run.', color: '#dc2626' });
  else
    content.push({
      table: {
        widths: ['*', 105, 105, 46, 34], headerRows: 1,
        body: [
          ['Check', 'Demand', 'Capacity', 'Use', ''].map((t) => ({ text: t, bold: true, fontSize: 8.5, color: '#374151', fillColor: HEAD_FILL })),
          ...r.checks.map((k) => [
            { text: rich(k.title) },
            quantityCell(tex, k.demand, 100),
            quantityCell(tex, k.capacity, 100),
            { text: Number.isFinite(k.utilisation) ? `${(k.utilisation * 100).toFixed(1)} %` : '—', alignment: 'right' },
            tag(k.status),
          ]),
        ],
      },
      layout: { hLineWidth: (i: number) => (i === 1 ? 0.8 : i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: (i: number) => (i === 1 ? INK : RULE), paddingTop: () => 4, paddingBottom: () => 4 },
      fontSize: 9,
    } as Content);
  if (r.warnings.length) content.push({ ul: r.warnings.map((w) => ({ text: rich(w) })), fontSize: 9, color: '#b45309', margin: [0, 8, 0, 0] } as Content);
  if (r.checks.length) content.push(figureBlock(figs, 'Utilisation of each check', { svg: pdfSvg(utilisationSvg(r.checks)), width: PAGE_W * 0.82, alignment: 'center' } as Content));

  // 3 calculation
  content.push(heading('3 Calculation', 1, { pageBreak: true }));
  content.push({ text: 'Each section sets out every step: the clause in the Ref. column, the formula, the numbers and the value in the Calculation column, and the value carried forward in the Output column. Sketches follow the steps they illustrate; the reinforcement drawings close the detailing.', color: '#374151', margin: [0, 0, 0, 6] });
  const groupFigs = groupFigures(r);
  r.groups.forEach((g, i) => content.push(...groupBlock(g, `3.${i + 1}`, tex, figs, groupFigs[g.id])));

  // 4 references
  content.push(
    heading('4 References', 1, { pageBreak: true }),
    { ul: r.docs.map((d) => ({ text: DOCS[d].full, margin: [0, 0, 0, 3] })), fontSize: 10 } as Content,
    { text: 'Clause, expression and table numbers in the calculation refer to these editions.', fontSize: 9.5, color: GREY, margin: [0, 8, 0, 0] },
    { text: DISCLAIMER, fontSize: 10, bold: true, margin: [0, 18, 0, 0] },
  );

  const title = 'EC2 RC Design Studio';
  return {
    pageSize: 'A4',
    pageMargins: [42, 72, 42, 70],
    info: { title: `${title}: calculation report${meta.project ? `, ${meta.project}` : ''}`, author: meta.student, creator: 'EC2 RC Design Studio, kasunsamarasinghe.com' },
    header: (page: number) => (page === 1 ? null : {
      margin: [42, 24, 42, 0],
      stack: [
        {
          columns: [
            { svg: assets.logoSvg, height: 20, width: logoWidth(assets.logoSvg, 20) },
            { text: [{ text: `${title} `, bold: true }, { text: `calculation report, ${kindLabel(r).replace(/^./, (ch) => ch.toLowerCase())}`, color: GREY }], fontSize: 9, margin: [10, 5, 0, 0], width: '*' },
            { text: meta.project ?? '', fontSize: 8.5, color: GREY, alignment: 'right', margin: [0, 6, 0, 0], width: 'auto' },
          ],
          lineHeight: 1.2,
        },
        { canvas: [{ type: 'line', x1: 0, y1: 8, x2: PAGE_W, y2: 8, lineWidth: 0.6, lineColor: RULE }] },
      ],
    }) as Content,
    footer: (page: number, pages: number) => (page === 1 ? coverFooter() : {
      // its own line height and room: the body's 1.5 spacing would push the footer text against the page edge
      margin: [42, 16, 42, 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: PAGE_W, y2: 0, lineWidth: 0.6, lineColor: RULE }] },
        {
          columns: [
            { text: `${title} calculation report. For learning: a qualified engineer must check this design before any real use.`, fontSize: 7.5, color: '#4b5563', width: '*' },
            { text: `Page ${page} of ${pages}`, fontSize: 9, bold: true, alignment: 'right', width: 80 },
          ],
          lineHeight: 1.2,
          margin: [0, 8, 0, 0],
        },
      ],
    }) as Content,
    content,
    // a heading needs real content under it on its page. Not counted: its own text (a heading is a one-cell band), the
    // containers, and the calculation table's head row, which pdfmake lists here but moves on with a first row that
    // does not fit. A heading in the last tenth of the page always moves on.
    // A calculation heading also carries the room its first row needs, in its id ("…-keep-150"; pdfmake passes only a
    // few fields of a node here): pdfmake lists a first row that will not fit as if it were on the page, then moves it
    // on alone, so the room left is compared with that estimate.
    pageBreakBefore: (node: { headlineLevel?: number; id?: string; startPosition?: { verticalRatio?: number; pageInnerHeight?: number } }, following: PageNode[]) => {
      if (node.headlineLevel !== 1) return false;
      const ratio = node.startPosition?.verticalRatio ?? 0;
      const left = (node.startPosition?.pageInnerHeight ?? 700) * (1 - ratio);
      const keep = Number(/-keep-(\d+)$/.exec(node.id ?? '')?.[1] ?? 0);
      return !following.some(isContent) || ratio > 0.9 || left < keep;
    },
    styles: {
      title: { fontSize: 18, bold: true },
      h1: { fontSize: 16, bold: true, margin: [0, 0, 0, 10], lineHeight: 1.2 },
      h2: { fontSize: 11.5, bold: true, color: '#1f2937', margin: [0, 0, 0, 0], lineHeight: 1.2 },
      h3: { fontSize: 11, bold: true, color: GREEN_INK, margin: [0, 8, 0, 4], lineHeight: 1.2 },
    },
    defaultStyle: { fontSize: 10, color: INK, lineHeight: 1.5 },
  } as TDocumentDefinitions;
}

/**
 * The Roboto font table from pdfmake's vfs_fonts.js, read as data. That file assigns to `this.pdfMake`,
 * which is undefined once bundled as a module, so it is imported as text and its object literal parsed.
 */
export function vfsFromSource(src: string): Record<string, string> {
  const start = src.indexOf('{', src.indexOf('.vfs'));
  const end = src.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('The PDF fonts could not be read.');
  return JSON.parse(src.slice(start, end + 1)) as Record<string, string>;
}

interface PdfMakeLike {
  vfs?: unknown;
  createPdf: (d: TDocumentDefinitions) => { download: (name: string, cb?: () => void) => void };
}

/**
 * pdfmake 0.2 reports layout errors as unhandled promise rejections and never calls the download callback,
 * so listen for them while the PDF is made; the caller then hears about a failure instead of waiting forever.
 */
export function savePdf(pdfMake: PdfMakeLike, def: TDocumentDefinitions, name: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const target = globalThis as { addEventListener?: (t: string, f: (e: Event) => void) => void; removeEventListener?: (t: string, f: (e: Event) => void) => void };
    const done = () => target.removeEventListener?.('unhandledrejection', onError);
    function onError(e: Event) {
      const reason = (e as Event & { reason?: unknown }).reason;
      done();
      e.preventDefault();
      reject(reason instanceof Error ? reason : new Error(String(reason)));
    }
    target.addEventListener?.('unhandledrejection', onError);
    try {
      pdfMake.createPdf(def).download(name, () => {
        done();
        resolve();
      });
    } catch (e) {
      done();
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/** Build and download the PDF; pdfmake and its fonts load on first use. */
export async function downloadPdf(r: MemberResult, meta: PdfMeta, assets: PdfAssets): Promise<void> {
  const [pm, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts.js?raw')]);
  const pdfMake = ((pm as { default?: unknown }).default ?? pm) as PdfMakeLike;
  pdfMake.vfs = vfsFromSource(fonts.default);
  await savePdf(pdfMake, buildDocDefinition(r, meta, assets), pdfFileName(meta, memberOf(r)));
}
