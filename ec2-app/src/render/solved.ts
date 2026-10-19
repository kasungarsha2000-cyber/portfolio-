// Every calculation is shown through to its value: symbolic line, then the numbers put in, ending "= value unit".
import { texNum } from '../engine/report/format';
import type { Quantity } from '../engine/report/types';

/** A unit as TeX (upright, with proper superscripts). */
export function unitTex(unit: string): string {
  if (!unit) return '';
  if (unit === '‰') return '\\text{‰}';
  if (unit === '%') return '\\%';
  return `\\mathrm{${unit.replace(/²/g, '^{2}').replace(/³/g, '^{3}').replace(/·/g, '\\cdot ').replace(/⁻/g, '^{-}')}}`;
}

/** Does the last "= …" of the line already show this value (at the precision written)? */
function endsWithValue(tex: string, value: number): boolean {
  const last = tex.split('=').pop()!.trim();
  const m = /^-?\d+(?:\.(\d+))?/.exec(last);
  if (!m) return false;
  // the number must stand alone (optionally followed by its unit), not start more working such as "1 × 2.028/1.5"
  const rest = last.slice(m[0].length).trim();
  if (rest && !/^(\\[ ,;]|\\text\b|\\mathrm\b|\\%|[A-Za-z%‰])/.test(rest)) return false;
  const decimals = m[1]?.length ?? 0;
  return Math.abs(parseFloat(m[0]) - value) <= 0.5 * 10 ** -decimals + 1e-9;
}

export function solvedLines(s: { latexSymbolic?: string; latexSubstituted?: string; result?: Quantity }): { symbolic?: string; substituted?: string } {
  const r = s.result;
  if (!r) return { symbolic: s.latexSymbolic, substituted: s.latexSubstituted };
  const tail = `${texNum(r.value, r.digits)}${r.unit ? `\\ ${unitTex(r.unit)}` : ''}`;
  if (!s.latexSubstituted) return { symbolic: s.latexSymbolic, substituted: `${r.symbol} = ${tail}` };
  if (endsWithValue(s.latexSubstituted, r.value)) return { symbolic: s.latexSymbolic, substituted: s.latexSubstituted };
  return { symbolic: s.latexSymbolic, substituted: `${s.latexSubstituted} = ${tail}` };
}
