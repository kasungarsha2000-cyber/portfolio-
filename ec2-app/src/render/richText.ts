// Plain-text notes and titles use engineering shorthand such as "A_s,req" or "σ_s"; split them into parts
// (italic symbol, subscript) so the screen and the PDF can show proper subscripts.
export interface RichPart {
  text: string;
  italic?: boolean;
  sub?: boolean;
}

// a symbol (one letter, optionally starred: m*, φ*) then _ and the subscript: letters, digits or Greek, groups joined by
// commas or decimal points (A_s,req, f_ctk,0.05, Δc_dur,γ); a full stop or comma that ends the sentence stays outside
const SUB = '[A-Za-z0-9α-ωΑ-Ω]+(?:[,.][A-Za-z0-9α-ωΑ-Ω]+)*';
const SYMBOL_SUB = new RegExp(String.raw`([A-Za-zα-ωΑ-Ω]\*?)_(\{[^}]*\}|${SUB})`, 'g');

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
