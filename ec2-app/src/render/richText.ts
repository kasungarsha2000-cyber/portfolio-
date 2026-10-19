// Plain-text notes and titles use engineering shorthand such as "A_s,req" or "σ_s"; split them into parts
// (italic symbol, subscript) so the screen and the PDF can show proper subscripts.
export interface RichPart {
  text: string;
  italic?: boolean;
  sub?: boolean;
}

const SYMBOL_SUB = /([A-Za-zα-ωΑ-Ω])_(\{[^}]*\}|[A-Za-z0-9]+(?:,[A-Za-z0-9]+)*)/g;

export function richParts(text: string): RichPart[] {
  const parts: RichPart[] = [];
  let at = 0;
  for (const m of text.matchAll(SYMBOL_SUB)) {
    const i = m.index ?? 0;
    if (i > at) parts.push({ text: text.slice(at, i) });
    const sub = m[2].startsWith('{') ? m[2].slice(1, -1) : m[2];
    parts.push({ text: m[1], italic: true }, { text: sub, sub: true });
    at = i + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts.length ? parts : [{ text }];
}
