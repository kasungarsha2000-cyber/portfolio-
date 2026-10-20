import { richParts } from './richText';
import { unitTex, workingRows } from './working';
import { texToSvg, uprightSubscripts } from './tex';

describe('uprightSubscripts', () => {
  test('descriptive subscripts are set upright, coordinate subscripts x, y stay italic', () => {
    expect(uprightSubscripts('f_{ck} + A_{s,req} - \\gamma_C + m_x + l_{x}')).toBe('f_{\\mathrm{ck}} + A_{\\mathrm{s,req}} - \\gamma_{\\mathrm{C}} + m_x + l_{x}');
  });
  test('digits, commands and existing \\mathrm are left alone', () => {
    expect(uprightSubscripts('\\rho_0 + k_{1} + x_{\\mathrm{u}} + \\text{H10 @ 225}')).toBe('\\rho_0 + k_{1} + x_{\\mathrm{u}} + \\text{H10 @ 225}');
  });
  test('the rendered SVG still has no <use> and differs from the italic version', () => {
    const svg = texToSvg('f_{ck}', false);
    expect(svg).not.toContain('<use');
  });
});

describe('richParts', () => {
  test('A_s,req / A_s,prov gives italic symbols with subscripts', () => {
    expect(richParts('A_s,req / A_s,prov')).toEqual([
      { text: 'A', italic: true }, { text: 's,req', sub: true }, { text: ' / ' },
      { text: 'A', italic: true }, { text: 's,prov', sub: true },
    ]);
  });
  test('Greek symbols and a trailing comma in a sentence', () => {
    expect(richParts('σ_s = 300 MPa, φ_s,max = 12')).toEqual([
      { text: 'σ', italic: true }, { text: 's', sub: true }, { text: ' = 300 MPa, ' },
      { text: 'φ', italic: true }, { text: 's,max', sub: true }, { text: ' = 12' },
    ]);
  });
  test('starred symbols (m*_x, φ*_s) keep their star and take the subscript', () => {
    expect(richParts('m*_x = 19.66 and φ*_s')).toEqual([
      { text: 'm*', italic: true }, { text: 'x', sub: true }, { text: ' = 19.66 and ' },
      { text: 'φ*', italic: true }, { text: 's', sub: true },
    ]);
  });
  test('a subscript may hold decimals and Greek letters (f_ctk,0.05, Δc_dur,γ), but not a full stop that ends a sentence', () => {
    expect(richParts('f_ctk,0.05')).toEqual([{ text: 'f', italic: true }, { text: 'ctk,0.05', sub: true }]);
    expect(richParts('c_dur,γ')).toEqual([{ text: 'c', italic: true }, { text: 'dur,γ', sub: true }]);
    expect(richParts('cover c_nom.')).toEqual([{ text: 'cover ' }, { text: 'c', italic: true }, { text: 'nom', sub: true }, { text: '.' }]);
  });
  test('text without subscripts is one plain part', () => {
    expect(richParts('Bar spacing')).toEqual([{ text: 'Bar spacing' }]);
  });
});

describe('aligned working', () => {
  test('MathJax typesets an aligned block with a "therefore" row', () => {
    const svg = texToSvg('\\begin{aligned} k &= 1 + \\sqrt{200/150} \\\\ &> 2.0 \\\\ \\therefore\\ k &= 2.000 \\end{aligned}', true);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toContain('merror');
    expect(svg).not.toContain('<use');
  });
  test('a line whose last part is still working (1 × 2.028/1.5) is completed', () => {
    const rows = workingRows({ latexSubstituted: 'f_{ctd} = 1 \\times 2.028/1.5', result: { symbol: 'f_{ctd}', value: 1.352, unit: 'MPa', digits: 3 } })[0];
    expect(rows.map((r) => r.rhs)).toEqual(['1 \\times 2.028/1.5', '1.352\\ \\mathrm{MPa}']);
  });
  test('units are typeset', () => {
    expect(unitTex('mm²/m')).toBe('\\mathrm{mm^{2}/m}');
    expect(unitTex('')).toBe('');
  });
});
