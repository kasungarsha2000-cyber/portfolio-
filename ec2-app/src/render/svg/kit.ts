// Drawing kit for the engineering sketches: dimension lines with ticks, arrows, supports, loads and concrete stipple.
// Plain SVG elements only (no <pattern>, <marker> or <use>) so pdfmake draws them exactly as the browser does.
import { c, esc, FONT, text } from './util';

export const PAL = {
  ink: '#111111',
  dim: '#4b5563',
  faint: '#9ca3af',
  concrete: '#eef1ee',
  concreteEdge: '#1f2937',
  speck: '#8b958f',
  steel: '#1f2933',
  green: '#15803d',
  greenFill: '#dcfce7',
  greenSoft: '#f0fdf4',
  blue: '#1d4ed8',
  blueFill: '#dbeafe',
  red: '#b91c1c',
  redFill: '#fee2e2',
  amber: '#b45309',
} as const;

export function line(x1: number, y1: number, x2: number, y2: number, o: { stroke?: string; width?: number; dash?: string; cap?: 'round' | 'butt' } = {}): string {
  return `<line x1="${c(x1)}" y1="${c(y1)}" x2="${c(x2)}" y2="${c(y2)}" stroke="${o.stroke ?? PAL.ink}" stroke-width="${o.width ?? 1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.cap ? ` stroke-linecap="${o.cap}"` : ''}/>`;
}

export function rect(x: number, y: number, w: number, h: number, o: { fill?: string; stroke?: string; width?: number; rx?: number; dash?: string } = {}): string {
  return `<rect x="${c(x)}" y="${c(y)}" width="${c(Math.max(w, 0))}" height="${c(Math.max(h, 0))}"${o.rx ? ` rx="${o.rx}"` : ''} fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? 'none'}" stroke-width="${o.width ?? 1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
}

export function poly(points: [number, number][], o: { fill?: string; stroke?: string; width?: number; close?: boolean; dash?: string } = {}): string {
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'} ${c(x)} ${c(y)}`).join(' ') + (o.close === false ? '' : ' Z');
  return `<path d="${d}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? 'none'}" stroke-width="${o.width ?? 1}" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
}

/** A filled triangular arrow head with its tip at (x, y), pointing along the angle (radians). */
export function head(x: number, y: number, angle: number, size = 7, fill: string = PAL.ink): string {
  const a = 0.42;
  const p1: [number, number] = [x - size * Math.cos(angle - a), y - size * Math.sin(angle - a)];
  const p2: [number, number] = [x - size * Math.cos(angle + a), y - size * Math.sin(angle + a)];
  return poly([[x, y], p1, p2], { fill });
}

/** A line with an arrow head at the second end. */
export function arrow(x1: number, y1: number, x2: number, y2: number, o: { color?: string; width?: number; size?: number } = {}): string {
  const color = o.color ?? PAL.ink;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const size = o.size ?? 7;
  // stop the shaft inside the head so the tip stays sharp
  const sx = x2 - Math.cos(ang) * size * 0.6;
  const sy = y2 - Math.sin(ang) * size * 0.6;
  return line(x1, y1, sx, sy, { stroke: color, width: o.width ?? 1.4 }) + head(x2, y2, ang, size, color);
}

/** An architectural tick (45° slash) used at the ends of dimension lines. */
const tick = (x: number, y: number, color: string) => line(x - 4, y + 4, x + 4, y - 4, { stroke: color, width: 1.2 });

/**
 * Horizontal dimension between x1 and x2 on the line y, with extension lines from `from` (the measured edge) and the label
 * above (or below) the line.
 */
export function dimH(x1: number, x2: number, y: number, label: string, o: { from?: number; color?: string; below?: boolean; size?: number } = {}): string {
  const color = o.color ?? PAL.dim;
  const out = [line(x1, y, x2, y, { stroke: color, width: 0.9 }), tick(x1, y, color), tick(x2, y, color)];
  if (o.from !== undefined) {
    const dir = y > o.from ? 1 : -1;
    out.push(line(x1, o.from + dir * 3, x1, y + dir * 5, { stroke: color, width: 0.7 }), line(x2, o.from + dir * 3, x2, y + dir * 5, { stroke: color, width: 0.7 }));
  }
  const size = o.size ?? 12;
  out.push(text((x1 + x2) / 2, o.below ? y + size + 4 : y - 5, label, { anchor: 'middle', size, fill: color }));
  return out.join('');
}

/** Vertical dimension between y1 and y2 on the line x, with extension lines from `from` and the label to one side. */
export function dimV(x: number, y1: number, y2: number, label: string, o: { from?: number; color?: string; side?: 'left' | 'right'; size?: number } = {}): string {
  const color = o.color ?? PAL.dim;
  const out = [line(x, y1, x, y2, { stroke: color, width: 0.9 }), tick(x, y1, color), tick(x, y2, color)];
  if (o.from !== undefined) {
    const dir = x > o.from ? 1 : -1;
    out.push(line(o.from + dir * 3, y1, x + dir * 5, y1, { stroke: color, width: 0.7 }), line(o.from + dir * 3, y2, x + dir * 5, y2, { stroke: color, width: 0.7 }));
  }
  const side = o.side ?? 'right';
  out.push(text(side === 'right' ? x + 7 : x - 7, (y1 + y2) / 2 + 4, label, { anchor: side === 'right' ? 'start' : 'end', size: o.size ?? 12, fill: color }));
  return out.join('');
}

/** Deterministic pseudo-random numbers (mulberry32), so a drawing never changes between renders. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Concrete: a light fill with the stipple of dots and small aggregate triangles drawings use for concrete in section. */
export function concrete(x: number, y: number, w: number, h: number, o: { seed?: number; density?: number; outline?: boolean; fill?: string } = {}): string {
  const r = rng(o.seed ?? 7);
  const out = [rect(x, y, w, h, { fill: o.fill ?? PAL.concrete, stroke: o.outline === false ? 'none' : PAL.concreteEdge, width: 1.6 })];
  const n = Math.round(((w * h) / 1000) * (o.density ?? 1.1));
  const pad = 3;
  for (let i = 0; i < n; i++) {
    const px = x + pad + r() * (w - 2 * pad);
    const py = y + pad + r() * (h - 2 * pad);
    if (r() < 0.72) out.push(`<circle cx="${c(px)}" cy="${c(py)}" r="${c(0.55 + r() * 0.5)}" fill="${PAL.speck}"/>`);
    else {
      const s = 1.8 + r() * 1.8;
      const a = r() * Math.PI * 2;
      const pts: [number, number][] = [0, 1, 2].map((k) => [px + s * Math.cos(a + (k * 2 * Math.PI) / 3), py + s * Math.sin(a + (k * 2 * Math.PI) / 3)]);
      out.push(poly(pts, { stroke: PAL.speck, width: 0.7 }));
    }
  }
  return out.join('');
}

/** Short 45° hatch lines below (or beside) a ground line, as drawn under supports and against walls. */
export function hatch(x1: number, y1: number, x2: number, y2: number, o: { side?: 'below' | 'above' | 'left' | 'right'; step?: number; len?: number; color?: string } = {}): string {
  const color = o.color ?? PAL.ink;
  const step = o.step ?? 6;
  const len = o.len ?? 6;
  const out: string[] = [line(x1, y1, x2, y2, { stroke: color, width: 1.4 })];
  const L = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.floor(L / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (o.side === 'left') out.push(line(px, py, px - len, py + len, { stroke: color, width: 0.8 }));
    else if (o.side === 'right') out.push(line(px, py, px + len, py + len, { stroke: color, width: 0.8 }));
    else if (o.side === 'above') out.push(line(px, py, px + len, py - len, { stroke: color, width: 0.8 }));
    else out.push(line(px, py, px - len, py + len, { stroke: color, width: 0.8 }));
  }
  return out.join('');
}

/** A pinned support under the point (x, y): a triangle on a hatched base. */
export function pin(x: number, y: number, size = 12): string {
  return poly([[x, y], [x - size * 0.75, y + size], [x + size * 0.75, y + size]], { fill: '#fff', stroke: PAL.ink, width: 1.4 }) + hatch(x - size, y + size, x + size, y + size, { step: 5, len: 5 });
}

/** A roller support under the point (x, y). */
export function roller(x: number, y: number, size = 12): string {
  const r = size * 0.18;
  return poly([[x, y], [x - size * 0.7, y + size * 0.8], [x + size * 0.7, y + size * 0.8]], { fill: '#fff', stroke: PAL.ink, width: 1.4 })
    + `<circle cx="${c(x - size * 0.35)}" cy="${c(y + size * 0.8 + r)}" r="${c(r)}" fill="#fff" stroke="${PAL.ink}" stroke-width="1.1"/>`
    + `<circle cx="${c(x + size * 0.35)}" cy="${c(y + size * 0.8 + r)}" r="${c(r)}" fill="#fff" stroke="${PAL.ink}" stroke-width="1.1"/>`
    + hatch(x - size, y + size * 0.8 + 2 * r, x + size, y + size * 0.8 + 2 * r, { step: 5, len: 5 });
}

/** A fixed end: a hatched wall face at x from y1 to y2, the member on the `member` side. */
export function fixedWall(x: number, y1: number, y2: number, member: 'left' | 'right'): string {
  return hatch(x, y1, x, y2, { side: member === 'right' ? 'left' : 'right', step: 5, len: 6 });
}

/** A uniformly distributed load: arrows from yTop down to yBase between x1 and x2, with a top line and a label above. */
export function udl(x1: number, x2: number, yTop: number, yBase: number, label: string, o: { color?: string; spacing?: number } = {}): string {
  const color = o.color ?? PAL.red;
  const n = Math.max(2, Math.round((x2 - x1) / (o.spacing ?? 26)));
  const out = [line(x1, yTop, x2, yTop, { stroke: color, width: 1.3 })];
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    out.push(arrow(x, yTop, x, yBase - 1, { color, width: 1.1, size: 6 }));
  }
  out.push(text((x1 + x2) / 2, yTop - 7, label, { anchor: 'middle', size: 13, fill: color, weight: 700 }));
  return out.join('');
}

/** A label with a leader line from a point on the drawing. */
export function leader(x1: number, y1: number, x2: number, y2: number, label: string, o: { anchor?: 'start' | 'end'; color?: string; size?: number } = {}): string {
  const color = o.color ?? PAL.ink;
  const anchor = o.anchor ?? (x2 >= x1 ? 'start' : 'end');
  return `<circle cx="${c(x1)}" cy="${c(y1)}" r="1.8" fill="${color}"/>` + line(x1, y1, x2, y2, { stroke: color, width: 0.8 })
    + text(anchor === 'start' ? x2 + 3 : x2 - 3, y2 + 4, label, { anchor, size: o.size ?? 12, fill: color });
}

/** A small caption-style title at the top-left of a panel. */
export const panelTitle = (x: number, y: number, s: string) => text(x, y, s, { size: 12.5, weight: 700, fill: PAL.dim });

/** A rebar in section: dark disc with a small highlight so it reads as steel. */
export function bar(x: number, y: number, r: number): string {
  return `<circle cx="${c(x)}" cy="${c(y)}" r="${c(r)}" fill="${PAL.steel}"/>`
    + (r >= 3 ? `<circle cx="${c(x - r * 0.3)}" cy="${c(y - r * 0.3)}" r="${c(r * 0.32)}" fill="#6b7785"/>` : '');
}

export { esc, FONT };
