// The student's own National Annex: every NDP the tool uses, grouped as the Eurocodes list them.
import type { ReactNode } from 'react';
import { customFrom, PSI_GROUPS, SYSTEMS } from '../../engine/ndp/custom';
import { RECOMMENDED } from '../../engine/ndp/recommended';
import { SRI_LANKA } from '../../engine/ndp/sriLanka';
import type { CustomNa, PsiGroup, SpacingRule, SpanDepthSystem } from '../../engine/ndp/types';
import { CheckField, NumberField, SelectField, SubHead, TextField } from './fields';

const PSI_LABEL: Record<PsiGroup, string> = { A: 'A — domestic', B: 'B — offices', C: 'C — assembly', D: 'D — shopping', H: 'H — roofs', wind: 'Wind' };
const SYSTEM_LABEL: Record<SpanDepthSystem, string> = {
  'simply-supported': 'K, simply supported',
  'end-span': 'K, end span',
  'interior-span': 'K, interior span',
  'flat-slab': 'K, flat slab',
  cantilever: 'K, cantilever',
};
const SMAX: [keyof CustomNa['smax'], string][] = [
  ['mainGeneral', 'Main bars'],
  ['secondaryGeneral', 'Secondary bars'],
  ['mainPeak', 'Main bars, max-moment areas'],
  ['secondaryPeak', 'Secondary bars, max-moment areas'],
];

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SubHead>{title}</SubHead>
      {children}
    </>
  );
}

export function CustomNaInputs({ value: c, onChange, beam = false, column = false }: { value: CustomNa; onChange: (c: CustomNa) => void; beam?: boolean; column?: boolean }) {
  const set = (patch: Partial<CustomNa>) => onChange({ ...c, ...patch });
  const num = (label: string, key: keyof CustomNa, step = 0.01) => (
    <NumberField compact label={label} value={c[key] as number} step={step} onChange={(v) => set({ [key]: v } as Partial<CustomNa>)} />
  );
  const setPsi = (g: PsiGroup, k: 'psi0' | 'psi1' | 'psi2', v: number) => set({ psi: { ...c.psi, [g]: { ...c.psi[g], [k]: v } } });
  const setRule = (key: keyof CustomNa['smax'], i: 0 | 1, v: number) => {
    const rule = [...c.smax[key]] as SpacingRule;
    rule[i] = v;
    set({ smax: { ...c.smax, [key]: rule } });
  };
  return (
    <div className="ec2-na-custom ec2-span-all">
      <TextField label="Name of the annex" value={c.name} placeholder="e.g. NA to BS EN 1992-1-1:2004" hint="Printed on the calc sheet and the PDF." onChange={(name) => set({ name })} />
      <div className="ec2-na-start ec2-span-all" role="group" aria-label="Fill in the values from">
        <span>Fill in from</span>
        <button type="button" className="ec2-btn ec2-btn--quiet" onClick={() => onChange(customFrom(RECOMMENDED, c.name))}>Recommended values</button>
        <button type="button" className="ec2-btn ec2-btn--quiet" onClick={() => onChange(customFrom(SRI_LANKA, c.name))}>Sri Lanka NA</button>
      </div>

      <div className="ec2-na-grid">
        <Block title="Actions (EN 1990, Table A1.2(B))">
          {num('γ_G,sup', 'gammaGsup')}
          {num('γ_G,inf', 'gammaGinf')}
          {num('γ_Q', 'gammaQ')}
          {num('ξ', 'xi')}
        </Block>

        <SubHead>Combination factors ψ (EN 1990, Table A1.1)</SubHead>
        <table className="ec2-psi ec2-span-all">
          <thead>
            <tr><th scope="col">Category</th><th scope="col">ψ<sub>0</sub></th><th scope="col">ψ<sub>1</sub></th><th scope="col">ψ<sub>2</sub></th></tr>
          </thead>
          <tbody>
            {PSI_GROUPS.map((g) => (
              <tr key={g}>
                <th scope="row">{PSI_LABEL[g]}</th>
                {(['psi0', 'psi1', 'psi2'] as const).map((k) => (
                  <td key={k}>
                    <input
                      type="number"
                      inputMode="decimal"
                      step={0.1}
                      min={0}
                      max={1}
                      aria-label={`ψ${k === 'psi0' ? '₀' : k === 'psi1' ? '₁' : '₂'}, ${PSI_LABEL[g]}`}
                      value={Number.isFinite(c.psi[g][k]) ? c.psi[g][k] : ''}
                      onChange={(e) => setPsi(g, k, e.target.value.trim() === '' ? NaN : Number(e.target.value))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <Block title="Materials (EN 1992-1-1, 2.4.2.4, 3.1.6, 3.2.2)">
          {num('γ_C', 'gammaC')}
          {num('γ_S', 'gammaS')}
          {num('α_cc', 'alphaCC')}
          {num('α_ct', 'alphaCT')}
          {num('f_yk,max (MPa)', 'fykMax', 10)}
        </Block>

        <Block title="Cover (4.4.1.2, 4.4.1.3)">
          {num('Δc_dev (mm)', 'deltaCdev', 1)}
          {num('Δc_dur,γ (mm)', 'deltaCdurGamma', 1)}
          {num('Δc_dur,st (mm)', 'deltaCdurSt', 1)}
          {num('Δc_dur,add (mm)', 'deltaCdurAdd', 1)}
        </Block>

        <Block title="Analysis (5.1.3, 5.5)">
          {num('k_1', 'k1')}
          {num('k_2', 'k2')}
          {num('k_5', 'k5')}
          <SelectField<CustomNa['loadArrangement']>
            label="Load arrangements"
            wide
            value={c.loadArrangement}
            options={[{ value: 'ec2-recommended', label: 'EC2 recommendation (alternate and adjacent spans)' }, { value: 'sri-lanka', label: 'Sri Lanka options (a), (b), (c)' }]}
            onChange={(loadArrangement) => set({ loadArrangement })}
          />
        </Block>

        <Block title="Shear (6.2.2)">
          {num('C_Rd,c × γ_C', 'CRdcCoef', 0.005)}
          {num('v_min coefficient', 'vminCoef', 0.001)}
        </Block>

        <Block title="Cracking and deflection (7.3.1, 7.4.2)">
          {num('w_max, X0 and XC1 (mm)', 'wmaxX0XC1', 0.05)}
          {num('w_max, other classes (mm)', 'wmaxOther', 0.05)}
          {SYSTEMS.map((s) => (
            <NumberField key={s} compact label={SYSTEM_LABEL[s]} value={c.K[s]} step={0.1} onChange={(v) => set({ K: { ...c.K, [s]: v } })} />
          ))}
          <CheckField label="Limit A_s,prov/A_s,req in the span/depth check" checked={c.asProvRatioCap !== null} onChange={(on) => set({ asProvRatioCap: on ? 1.5 : null })} />
          {c.asProvRatioCap !== null && (
            <NumberField compact label="Largest A_s,prov/A_s,req" value={c.asProvRatioCap} step={0.1} onChange={(asProvRatioCap) => set({ asProvRatioCap })} />
          )}
        </Block>

        <Block title="Bar spacing (8.2, 9.3.1.1)">
          <p className="ec2-hint ec2-span-all">s_max = min(multiple × h; cap) for each kind of bar.</p>
          {SMAX.map(([key, label]) => (
            <div key={key} className="ec2-na-rule ec2-span-all">
              <NumberField compact label={`${label}: multiple of h`} value={c.smax[key][0]} step={0.5} onChange={(v) => setRule(key, 0, v)} />
              <NumberField compact label={`${label}: cap (mm)`} value={c.smax[key][1]} step={25} onChange={(v) => setRule(key, 1, v)} />
            </div>
          ))}
          <NumberField compact label="k_1, clear spacing" value={c.clearSpacing.k1} step={0.1} onChange={(k1) => set({ clearSpacing: { ...c.clearSpacing, k1 } })} />
          <NumberField compact label="k_2, clear spacing (mm)" value={c.clearSpacing.k2} step={1} onChange={(k2) => set({ clearSpacing: { ...c.clearSpacing, k2 } })} />
        </Block>

        {column && (
          <Block title="Columns (5.2, 9.5.2)">
            {num('θ_0, basic inclination', 'theta0', 0.001)}
            {num('φ_min, smallest column bar (mm)', 'phiMinColumn', 1)}
            {num('A_s,min, share of A_c', 'asMinColumnFactor', 0.001)}
            {num('A_s,max, share of A_c', 'asMaxColumn', 0.01)}
            {num('A_s,max, share of A_c at laps', 'asMaxColumnLap', 0.01)}
          </Block>
        )}
        {beam && (
          <Block title="Beams (9.2.1.2, 9.2.1.4)">
            {num('β_1, support moment share', 'beta1', 0.05)}
            {num('β_2, bottom steel at end supports', 'beta2', 0.05)}
          </Block>
        )}
      </div>
    </div>
  );
}
