// TeX → self-contained SVG (MathJax 3, fontCache 'none' so every SVG carries its own paths — needed for the PDF).
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import 'mathjax-full/js/input/tex/base/BaseConfiguration.js';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document('', {
  InputJax: new TeX({ packages: ['base', 'ams'] }),
  OutputJax: new SVG({ fontCache: 'none' }),
});

const cache = new Map<string, string>();

const COORDINATE = new Set(['x', 'y']);
const upright = (body: string) => (/[A-Za-z]/.test(body) && !COORDINATE.has(body) ? `_{\\mathrm{${body}}}` : null);

/** Descriptive subscripts (f_ck, A_s,req, γ_C) are set upright, as the Eurocodes print them; coordinate subscripts x, y stay italic. */
export function uprightSubscripts(tex: string): string {
  return tex
    .replace(/_\{([A-Za-z0-9,.]+)\}/g, (m, body: string) => upright(body) ?? m)
    .replace(/_([A-Za-z])/g, (m, body: string) => upright(body) ?? m);
}

export function texToSvg(tex: string, display: boolean): string {
  const key = `${display ? 'D' : 'I'}${tex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const node = doc.convert(uprightSubscripts(tex), { display });
  const svg = adaptor.innerHTML(node);
  if (cache.size > 2000) cache.clear();
  cache.set(key, svg);
  return svg;
}
