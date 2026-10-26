// A step's working laid out as an exam answer: one relation per line, the = signs lined up, ending in the value.
//   f_ctm = 0.30 f_ck^(2/3)
//         = 0.30 × 30^(2/3)
//         = 2.896 MPa
import { texNum } from '../engine/report/format';
import type { Quantity, Working } from '../engine/report/types';

export interface Row {
  /** '' on a continuation row */
  lhs: string;
  /** '' for a statement with no relation */
  rel: string;
  rhs: string;
}

const RELATIONS = new Set(['le', 'leq', 'ge', 'geq', 'lt', 'gt', 'ne', 'neq', 'approx']);
const OPEN = new Set(['{', '(', '[']);
const CLOSE = new Set(['}', ')', ']']);

/** A unit as TeX (upright, with proper superscripts). */
export function unitTex(unit: string): string {
  if (!unit) return '';
  if (unit === '‰') return '\\text{‰}';
  if (unit === '%') return '\\%';
  return `\\mathrm{${unit.replace(/²/g, '^{2}').replace(/³/g, '^{3}').replace(/·/g, '\\cdot ').replace(/⁻/g, '^{-}')}}`;
}

/** Walk the top level of a TeX string (outside braces and brackets), reporting each relation and where it sits. */
function relationsAt(tex: string): { at: number; end: number; rel: string }[] {
  const out: { at: number; end: number; rel: string }[] = [];
  let depth = 0;
  for (let i = 0; i < tex.length; i++) {
    const ch = tex[i];
    if (ch === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(tex.slice(i));
      if (!m) continue;
      const name = m[1];
      if (name === '{') depth++;
      else if (name === '}') depth--;
      else if (depth === 0 && RELATIONS.has(name)) out.push({ at: i, end: i + m[0].length, rel: `\\${name}` });
      i += m[0].length - 1;
    } else if (OPEN.has(ch)) depth++;
    else if (CLOSE.has(ch)) depth--;
    else if (depth === 0 && (ch === '=' || ch === '<' || ch === '>')) out.push({ at: i, end: i + 1, rel: ch });
  }
  return out;
}

/** The number of top-level relations in a TeX string. */
export const relationCount = (tex: string): number => relationsAt(tex).length;

/** "a = b ≤ c" → lhs "a", then each relation with its right-hand side. */
export function splitRelations(tex: string): { lhs: string; rels: { rel: string; rhs: string }[] } {
  const found = relationsAt(tex);
  if (found.length === 0) return { lhs: tex.trim(), rels: [] };
  const rels = found.map((r, k) => ({ rel: r.rel, rhs: tex.slice(r.end, k + 1 < found.length ? found[k + 1].at : tex.length).trim() }));
  return { lhs: tex.slice(0, found[0].at).trim(), rels };
}

const norm = (tex: string) => tex.replace(/\\[,;:! ]|\s+/g, '');

/** Does this right-hand side already show the value (at the precision written), standing alone with its unit? */
function showsValue(rhs: string, value: number): boolean {
  const m = /^-?\d+(?:\.(\d+))?/.exec(rhs.trim());
  if (!m) return false;
  const rest = rhs.trim().slice(m[0].length).trim();
  if (rest && !/^(\\[ ,;]|\\text\b|\\mathrm\b|\\%|[A-Za-z%‰])/.test(rest)) return false;
  const decimals = m[1]?.length ?? 0;
  return Math.abs(parseFloat(m[0]) - value) <= 0.5 * 10 ** -decimals + 1e-9;
}

const valueTex = (q: Quantity) => `${texNum(q.value, q.digits)}${q.unit ? `\\ ${unitTex(q.unit)}` : ''}`;

function chain(w: Working): Row[] {
  const rows: Row[] = [];
  const push = (lhs: string, rels: { rel: string; rhs: string }[]) => {
    if (rels.length === 0) return rows.push({ lhs, rel: '', rhs: '' });
    rels.forEach((r, k) => rows.push({ lhs: k === 0 ? lhs : '', ...r }));
  };
  const sym = w.latexSymbolic ? splitRelations(w.latexSymbolic) : null;
  if (sym) push(sym.lhs, sym.rels);
  if (w.latexSubstituted) {
    const sub = splitRelations(w.latexSubstituted);
    // the numbers continue the formula's chain when they start from the same symbol; a check starts its own row
    if (sym && sym.rels.length && sub.rels.length && norm(sub.lhs) === norm(sym.lhs)) push('', sub.rels);
    else push(sub.lhs, sub.rels);
  }
  const q = w.result;
  if (!q) return rows;
  const last = rows[rows.length - 1];
  if (!last || last.rel === '') rows.push({ lhs: q.symbol, rel: '=', rhs: valueTex(q) });
  else if (last.rel === '=') { if (!showsValue(last.rhs, q.value)) rows.push({ lhs: '', rel: '=', rhs: valueTex(q) }); }
  else rows.push({ lhs: `\\therefore\\ ${q.symbol}`, rel: '=', rhs: valueTex(q) });
  return rows;
}

/** The working of a step as blocks of rows: its parts, its own equation, then its comparison. */
export function workingRows(s: Working & { parts?: Working[]; compare?: Working }): Row[][] {
  return [...(s.parts ?? []), s, ...(s.compare ? [s.compare] : [])].map(chain).filter((b) => b.length > 0);
}

const rowTex = (r: Row) => (r.rel ? `${r.lhs} &${r.rel} ${r.rhs}`.trim() : `${r.lhs} &`);

/**
 * The working as one aligned TeX block, or null when there is nothing to show. Rows are 1.5 lines apart (MathJax sets
 * them 1.3 em apart; 2pt more is 0.2 em), with a wider gap between blocks.
 */
export function workingTex(s: Working & { parts?: Working[]; compare?: Working }): string | null {
  const blocks = workingRows(s);
  if (blocks.length === 0) return null;
  return `\\begin{aligned} ${blocks.map((b) => b.map(rowTex).join(' \\\\[2pt] ')).join(' \\\\[8pt] ')} \\end{aligned}`;
}
