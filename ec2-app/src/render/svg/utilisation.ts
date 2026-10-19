// Utilisation of every check as a horizontal bar, with the 100 % line.
import type { Check } from '../../engine/report/types';
import { c, GREEN, GREY, INK, RED, svgOpen, text } from './util';

const W = 640;
const ROW = 30;
const LABEL_W = 236;
const BAR_X = 244;
const BAR_W = 300; // = 100 % when nothing exceeds 1

const pct = (u: number) => (Number.isFinite(u) ? `${(u * 100).toFixed(1)} %` : 'no capacity');
const shortTitle = (t: string) => t.replace(/\s*\([^)]*\)\s*$/, '');

export function utilisationSvg(checks: Check[]): string {
  const finite = checks.map((k) => (Number.isFinite(k.utilisation) ? k.utilisation : 2));
  const scaleMax = Math.min(Math.max(1, ...finite), 2);
  const sx = (u: number) => BAR_X + (Math.min(u, scaleMax) / scaleMax) * BAR_W;
  const H = checks.length * ROW + 34;
  const out: string[] = [svgOpen(W, H, `Utilisation of ${checks.length} checks`)];
  checks.forEach((k, i) => {
    const y = 8 + i * ROW;
    const u = Number.isFinite(k.utilisation) ? k.utilisation : scaleMax;
    out.push(text(LABEL_W, y + 15, shortTitle(k.title), { anchor: 'end', size: 12.5 }));
    out.push(`<rect x="${c(BAR_X)}" y="${c(y + 4)}" width="${c(BAR_W)}" height="14" rx="3" fill="#edf0ee"/>`);
    out.push(`<rect x="${c(BAR_X)}" y="${c(y + 4)}" width="${c(Math.max(sx(u) - BAR_X, 1))}" height="14" rx="3" fill="${k.status === 'pass' ? GREEN : RED}"/>`);
    out.push(text(BAR_X + BAR_W + 8, y + 15, pct(k.utilisation), { size: 12, weight: 700, fill: k.status === 'pass' ? INK : RED }));
  });
  const x100 = sx(1);
  const yEnd = 8 + checks.length * ROW;
  out.push(`<line x1="${c(x100)}" y1="4" x2="${c(x100)}" y2="${c(yEnd)}" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`);
  out.push(text(x100, yEnd + 16, '100 %', { anchor: 'middle', size: 11, fill: GREY }));
  out.push('</svg>');
  return out.join('');
}
