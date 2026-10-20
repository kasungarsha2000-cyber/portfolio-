import { richParts } from '../richText';
// Shared bits for the hand-built SVG drawings (screen and PDF use the same strings).
export const FONT = "'Plus Jakarta Sans', Arial, sans-serif";
export const INK = '#111111';
export const GREY = '#6b7280';
export const LIGHT = '#d1d5db';
export const GREEN = '#22c55e';
export const GREEN_INK = '#15803d';
export const RED = '#dc2626';

/** coordinate to 1 decimal */
export const c = (v: number) => String(Math.round(v * 10) / 10);

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Text with engineering subscripts (M_Ed, c_nom) drawn as lowered, smaller tspans (dy works in browsers and in the PDF). */
function body(s: string, size: number): string {
  // every run is a tspan; the run after a subscript carries the dy back to the baseline (no spacer glyph)
  let lowered = false;
  return richParts(s)
    .map((p) => {
      if (p.sub) {
        lowered = true;
        return `<tspan dy="${c(size * 0.3)}" font-size="${c(size * 0.72)}">${esc(p.text)}</tspan>`;
      }
      const back = lowered ? ` dy="${c(-size * 0.3)}"` : '';
      lowered = false;
      // symbols stay upright in drawings: the PDF's SVG renderer measures an italic run with other metrics and leaves a gap
      return `<tspan${back}>${esc(p.text)}</tspan>`;
    })
    .join('');
}

export function text(x: number, y: number, s: string, o: { size?: number; anchor?: 'start' | 'middle' | 'end'; fill?: string; weight?: number } = {}): string {
  const size = o.size ?? 13;
  return `<text x="${c(x)}" y="${c(y)}" font-family="${FONT}" font-size="${size}" text-anchor="${o.anchor ?? 'start'}" fill="${o.fill ?? INK}"${o.weight ? ` font-weight="${o.weight}"` : ''}>${body(s, size)}</text>`;
}

export function svgOpen(w: number, h: number, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c(w)} ${c(h)}" width="${c(w)}" height="${c(h)}" role="img" aria-label="${esc(label)}">`;
}
