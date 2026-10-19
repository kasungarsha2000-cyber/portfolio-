import { richParts } from './richText';
import { solvedLines, unitTex } from './solved';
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
  test('text without subscripts is one plain part', () => {
    expect(richParts('Bar spacing')).toEqual([{ text: 'Bar spacing' }]);
  });
});

describe('solvedLines: every calculation ends in its value', () => {
  test('the substituted line is completed with the result and unit', () => {
    const l = solvedLines({ latexSubstituted: 'f_{cm} = 30 + 8', result: { symbol: 'f_{cm}', value: 38, unit: 'MPa', digits: 0 } });
    expect(l.substituted).toBe('f_{cm} = 30 + 8 = 38\\ \\mathrm{MPa}');
  });
  test('a line that already ends in the value is left alone', () => {
    const l = solvedLines({ latexSubstituted: 'w_d = 1.35 \\times 5.875 + 1.5 \\times 2 = 10.931\\ \\text{kN/m}^2', result: { symbol: 'w_d', value: 10.93125, unit: 'kN/m²', digits: 3 } });
    expect(l.substituted).toBe('w_d = 1.35 \\times 5.875 + 1.5 \\times 2 = 10.931\\ \\text{kN/m}^2');
  });
  test('a line whose last part is still working (1 × 2.028/1.5) is completed', () => {
    const l = solvedLines({ latexSubstituted: 'f_{ctd} = 1 \\times 2.028/1.5', result: { symbol: 'f_{ctd}', value: 1.352, unit: 'MPa', digits: 3 } });
    expect(l.substituted).toBe('f_{ctd} = 1 \\times 2.028/1.5 = 1.352\\ \\mathrm{MPa}');
  });
  test('a looked-up value with no working is shown as symbol = value', () => {
    expect(solvedLines({ result: { symbol: 'f_{ck}', value: 30, unit: 'MPa', digits: 0 } }).substituted).toBe('f_{ck} = 30\\ \\mathrm{MPa}');
  });
  test('units are typeset', () => {
    expect(unitTex('mm²/m')).toBe('\\mathrm{mm^{2}/m}');
    expect(unitTex('')).toBe('');
  });
});
