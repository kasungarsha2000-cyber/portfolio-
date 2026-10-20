import { customFrom } from '../../engine/ndp/custom';
import { SRI_LANKA } from '../../engine/ndp/sriLanka';
import type { OneWaySlabInput, TwoWaySlabInput } from '../../engine/slab/types';
import { activeInput, DEFAULT_FORM, normaliseForm, runDesign, switchKind, type SlabForm } from './form';

const withSingle = (patch: Partial<OneWaySlabInput>): SlabForm => ({
  ...DEFAULT_FORM,
  byKind: { ...DEFAULT_FORM.byKind, single: { ...DEFAULT_FORM.byKind.single, ...patch } },
});

describe('slab form', () => {
  test('switching type keeps the shared inputs and the new type keeps its own geometry', () => {
    const f = withSingle({ na: 'india', concrete: 'C35/45', loads: { ...DEFAULT_FORM.byKind.single.loads, qk: 3 } });
    const g = switchKind(f, 'cantilever');
    const c = activeInput(g) as OneWaySlabInput;
    expect(g.kind).toBe('cantilever');
    expect(c.na).toBe('india');
    expect(c.concrete).toBe('C35/45');
    expect(c.loads.qk).toBe(3);
    expect(c.h).toBe(200);
    expect(c.clearSpans).toEqual([1500]);
  });

  test('a custom National Annex is carried across slab types and kept by a save', () => {
    const customNa = { ...customFrom(SRI_LANKA, 'Mine'), gammaC: 1.4 };
    const f = withSingle({ na: 'custom', customNa });
    const g = switchKind(f, 'two-way');
    expect(activeInput(g).customNa).toEqual(customNa);
    const saved = JSON.parse(JSON.stringify(g));
    delete saved.byKind['two-way'].customNa.psi.wind;
    delete saved.byKind['two-way'].customNa.k5;
    const n = normaliseForm(saved)!;
    const c = activeInput(n).customNa!;
    expect(c.gammaC).toBe(1.4);
    expect(c.alphaCC).toBe(0.85);
    expect(c.k5).toBe(0.7);
    expect(c.psi.wind).toEqual({ psi0: 0.6, psi1: 0.2, psi2: 0 });
    expect(runDesign(n).status).toBe('pass');
  });

  test('normaliseForm rejects data that is not slab inputs', () => {
    expect(normaliseForm(null)).toBeNull();
    expect(normaliseForm('slab')).toBeNull();
    expect(normaliseForm({ kind: 'beam', byKind: {} })).toBeNull();
  });

  test('normaliseForm fills fields missing from a partial save', () => {
    const f = normaliseForm({ kind: 'single', byKind: { single: { h: 190 } } })!;
    expect(activeInput(f).h).toBe(190);
    expect(activeInput(f).loads.qk).toBe(2);
    expect((f.byKind['two-way'] as TwoWaySlabInput).lxClear).toBe(3800);
  });

  test('an empty number field gives a clear message instead of a design', () => {
    const tw = DEFAULT_FORM.byKind['two-way'];
    const f: SlabForm = { ...DEFAULT_FORM, kind: 'two-way', byKind: { ...DEFAULT_FORM.byKind, 'two-way': { ...tw, loads: { ...tw.loads, qk: NaN } } } };
    const r = runDesign(f);
    expect(r.status).toBe('fail');
    expect(r.checks).toEqual([]);
    expect(r.message).toBe('Imposed load q_k (kN/m²): enter a number.');
  });

  test('runDesign designs the active slab type', () => {
    expect(runDesign(DEFAULT_FORM).kind).toBe('one-way');
    expect(runDesign(switchKind(DEFAULT_FORM, 'two-way')).kind).toBe('two-way');
  });

  test('normaliseForm keeps the example value wherever a saved field has the wrong shape', () => {
    const f = normaliseForm({ kind: 'continuous', byKind: { continuous: { clearSpans: 5, bars: null, loads: 'x', h: '200', concrete: 'C35/45' } } })!;
    const c = f.byKind.continuous;
    expect(c.clearSpans).toEqual(DEFAULT_FORM.byKind.continuous.clearSpans);
    expect(c.supportWidths).toEqual(DEFAULT_FORM.byKind.continuous.supportWidths);
    expect(c.bars).toEqual({ mode: 'auto' });
    expect(c.loads).toEqual(DEFAULT_FORM.byKind.continuous.loads);
    expect(c.h).toBe(175);
    expect(c.concrete).toBe('C35/45');
  });

  test('spans and support widths that do not match are both reset', () => {
    const f = normaliseForm({ kind: 'continuous', byKind: { continuous: { clearSpans: [3000, 3000], supportWidths: [200, 200] } } })!;
    expect(f.byKind.continuous.clearSpans).toEqual(DEFAULT_FORM.byKind.continuous.clearSpans);
    expect(f.byKind.continuous.supportWidths).toEqual(DEFAULT_FORM.byKind.continuous.supportWidths);
    const ok = normaliseForm({ kind: 'continuous', byKind: { continuous: { clearSpans: [3000, 3000], supportWidths: [200, 200, 200] } } })!;
    expect(ok.byKind.continuous.clearSpans).toEqual([3000, 3000]);
  });

  test('runDesign never throws, even for a malformed form', () => {
    const bad = { kind: 'single', byKind: { ...DEFAULT_FORM.byKind, single: { ...DEFAULT_FORM.byKind.single, loads: undefined } } } as unknown as SlabForm;
    const r = runDesign(bad);
    expect(r.status).toBe('fail');
    expect(r.message).toContain('could not be designed');
  });
});
