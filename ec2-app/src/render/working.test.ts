import { relationCount, splitRelations, workingRows, workingTex } from './working';

describe('splitRelations', () => {
  test('splits a chain at every top-level relation', () => {
    expect(splitRelations('f_{ctm} = 0.30 \\times 30^{2/3} = 2.896')).toEqual({
      lhs: 'f_{ctm}',
      rels: [{ rel: '=', rhs: '0.30 \\times 30^{2/3}' }, { rel: '=', rhs: '2.896' }],
    });
  });
  test('relations inside braces, brackets and \\left( … \\right) are part of the term', () => {
    expect(splitRelations('k = 1 + \\sqrt{200/d} \\quad (\\le 2.0)').rels).toHaveLength(1);
    expect(splitRelations('a = \\left(b = c\\right) + \\max\\{x;\\ y = z\\}').rels).toHaveLength(1);
  });
  test('\\left is not read as \\le, and inequalities are relations', () => {
    expect(splitRelations('V_{Ed} \\le V_{Rd,c}')).toEqual({ lhs: 'V_{Ed}', rels: [{ rel: '\\le', rhs: 'V_{Rd,c}' }] });
    expect(splitRelations('x = \\left(1 + y\\right) > 2').rels.map((r) => r.rel)).toEqual(['=', '>']);
  });
});

describe('workingRows: one relation per row, exam style', () => {
  test('formula, numbers, value — each on its own row', () => {
    const rows = workingRows({
      latexSymbolic: 'f_{ctm} = 0.30\\,f_{ck}^{2/3}',
      latexSubstituted: 'f_{ctm} = 0.30 \\times 30^{2/3}',
      result: { symbol: 'f_{ctm}', value: 2.8964, unit: 'MPa', digits: 3 },
    });
    expect(rows).toEqual([[
      { lhs: 'f_{ctm}', rel: '=', rhs: '0.30\\,f_{ck}^{2/3}' },
      { lhs: '', rel: '=', rhs: '0.30 \\times 30^{2/3}' },
      { lhs: '', rel: '=', rhs: '2.896\\ \\mathrm{MPa}' },
    ]]);
  });

  test('a line that already ends in the value is not repeated', () => {
    const rows = workingRows({
      latexSymbolic: 'w_d = \\gamma_G G_k',
      latexSubstituted: 'w_d = 1.35 \\times 5.875 = 7.931\\ \\text{kN/m}^2',
      result: { symbol: 'w_d', value: 7.93125, unit: 'kN/m²', digits: 3 },
    })[0];
    expect(rows.map((r) => r.rhs)).toEqual(['\\gamma_G G_k', '1.35 \\times 5.875', '7.931\\ \\text{kN/m}^2']);
  });

  test('a capped value: the comparison gets its own row and "∴ symbol = value" ends the chain', () => {
    const rows = workingRows({
      latexSymbolic: 'k = 1 + \\sqrt{200/d} \\quad (\\le 2.0)',
      latexSubstituted: 'k = 1 + \\sqrt{200/150.0} = 2.155 > 2.0',
      result: { symbol: 'k', value: 2, unit: '', digits: 3 },
    })[0];
    expect(rows.slice(-3)).toEqual([
      { lhs: '', rel: '=', rhs: '2.155' },
      { lhs: '', rel: '>', rhs: '2.0' },
      { lhs: '\\therefore\\ k', rel: '=', rhs: '2.000' },
    ]);
  });

  test('a check starts its own row of numbers under the symbols', () => {
    expect(workingRows({ latexSymbolic: 'V_{Ed} \\le V_{Rd,c}', latexSubstituted: '20.77 \\le 81.33\\ \\text{kN/m}' })).toEqual([[
      { lhs: 'V_{Ed}', rel: '\\le', rhs: 'V_{Rd,c}' },
      { lhs: '20.77', rel: '\\le', rhs: '81.33\\ \\text{kN/m}' },
    ]]);
  });

  test('parts are worked first, then the step, then its comparison', () => {
    const blocks = workingRows({
      parts: [
        { latexSymbolic: 'A_{s,min,1} = 0.26\\,\\dfrac{f_{ctm}}{f_{yk}}\\,b_t d', latexSubstituted: 'A_{s,min,1} = 0.26 \\times \\dfrac{2.896}{500} \\times 1000 \\times 125.0', result: { symbol: 'A_{s,min,1}', value: 188.26, unit: 'mm²/m', digits: 1 } },
        { latexSymbolic: 'A_{s,min,2} = 0.0013\\,b_t d', latexSubstituted: 'A_{s,min,2} = 0.0013 \\times 1000 \\times 125.0', result: { symbol: 'A_{s,min,2}', value: 162.5, unit: 'mm²/m', digits: 1 } },
      ],
      latexSymbolic: 'A_{s,min} = \\max(A_{s,min,1};\\ A_{s,min,2})',
      latexSubstituted: 'A_{s,min} = \\max(188.3;\\ 162.5)',
      result: { symbol: 'A_{s,min}', value: 188.26, unit: 'mm²/m', digits: 1 },
      compare: { latexSymbolic: 'A_{s,prov} \\ge A_{s,min}', latexSubstituted: '349.1 \\ge 188.3' },
    });
    expect(blocks).toHaveLength(4);
    expect(blocks[0].map((r) => r.rhs).slice(-1)[0]).toBe('188.3\\ \\mathrm{mm^{2}/m}');
    expect(blocks[2].map((r) => r.rhs)).toEqual(['\\max(A_{s,min,1};\\ A_{s,min,2})', '\\max(188.3;\\ 162.5)', '188.3\\ \\mathrm{mm^{2}/m}']);
  });

  test('a looked-up value with no working is symbol = value', () => {
    expect(workingRows({ result: { symbol: 'f_{ck}', value: 30, unit: 'MPa', digits: 0 } })).toEqual([[{ lhs: 'f_{ck}', rel: '=', rhs: '30\\ \\mathrm{MPa}' }]]);
  });

  test('nothing to show gives no rows', () => {
    expect(workingRows({})).toEqual([]);
  });
});

describe('workingTex', () => {
  test('an aligned block, one relation per row, = signs lined up, rows at 1.5 line spacing', () => {
    const tex = workingTex({ latexSymbolic: 'f_{cm} = f_{ck} + 8', latexSubstituted: 'f_{cm} = 30 + 8', result: { symbol: 'f_{cm}', value: 38, unit: 'MPa', digits: 0 } })!;
    expect(tex).toBe('\\begin{aligned} f_{cm} &= f_{ck} + 8 \\\\[2pt] &= 30 + 8 \\\\[2pt] &= 38\\ \\mathrm{MPa} \\end{aligned}');
    const rows = tex.replace(/^\\begin\{aligned\}|\\end\{aligned\}$/g, '').split(/\\\\(?:\[[^\]]*\])?/);
    for (const row of rows) expect(relationCount(row)).toBe(1);
  });
  test('blocks are separated by a little space', () => {
    const tex = workingTex({ parts: [{ latexSymbolic: 'a = 1' }], latexSymbolic: 'b = 2' })!;
    expect(tex).toContain('\\\\[8pt]');
  });
  test('no working gives null', () => {
    expect(workingTex({})).toBeNull();
  });
});
