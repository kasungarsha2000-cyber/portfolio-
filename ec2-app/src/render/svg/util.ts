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

export function text(x: number, y: number, s: string, o: { size?: number; anchor?: 'start' | 'middle' | 'end'; fill?: string; weight?: number } = {}): string {
  return `<text x="${c(x)}" y="${c(y)}" font-family="${FONT}" font-size="${o.size ?? 13}" text-anchor="${o.anchor ?? 'start'}" fill="${o.fill ?? INK}"${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc(s)}</text>`;
}

export function svgOpen(w: number, h: number, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c(w)} ${c(h)}" width="${c(w)}" height="${c(h)}" role="img" aria-label="${esc(label)}">`;
}
