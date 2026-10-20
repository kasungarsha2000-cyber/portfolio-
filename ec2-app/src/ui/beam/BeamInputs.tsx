import { useRef } from 'react';
import { IMPOSED_CATEGORIES, imposedLabel } from '../../engine/actions/imposed';
import type { EndSupport } from '../../engine/analysis/beam';
import type { SlOption } from '../../engine/analysis/arrangements';
import type { BeamInput, BeamResult, BeamShape } from '../../engine/beam/types';
import { BEAM_DIAMETERS, LINK_DIAMETERS, LINK_LEGS } from '../../engine/beam/validate';
import { EXPOSURE_LABELS } from '../../engine/durability/cover';
import { CONCRETE_CLASSES } from '../../engine/materials/concrete';
import { getProfile, listProfiles } from '../../engine/ndp';
import { customFrom } from '../../engine/ndp/custom';
import type { Exposure, ImposedCategory, NaId } from '../../engine/ndp/types';
import { Icon } from '../icons';
import { CustomNaInputs } from '../slab/CustomNaInputs';
import { CheckField, FieldGroup, NumberField, RadioGroup, SelectField, SubHead } from '../slab/fields';
import { activeBeam, BEAM_KIND_LABELS, BEAM_KINDS, BEAM_LABELS, beamSpanLabel, beamSupportLabel, switchBeamKind, type BeamForm, type BeamKind } from './form';

type Props = { form: BeamForm; result: BeamResult; onChange: (f: BeamForm) => void };

const optional = (v: number) => (Number.isNaN(v) ? undefined : v);
const END_LABELS: Record<EndSupport, string> = { pin: 'Pinned', fixed: 'Fixed (built in)', free: 'Free (cantilever)' };
const SHAPES: { value: BeamShape; label: string }[] = [
  { value: 'rect', label: 'Rectangular' },
  { value: 'T', label: 'T-beam' },
  { value: 'L', label: 'L-beam' },
];
const SL_OPTIONS: { value: SlOption; label: string }[] = [
  { value: 'b', label: '(b) All spans, then alternate spans loaded' },
  { value: 'a', label: '(a) Alternate and adjacent spans loaded' },
];
const diaOptions = BEAM_DIAMETERS.map((d) => ({ value: d, label: `H${d}` }));

export function BeamInputs({ form, result, onChange }: Props) {
  const input = activeBeam(form);
  const set = (patch: Partial<BeamInput>) => onChange({ ...form, byKind: { ...form.byKind, [form.kind]: { ...input, ...patch } } });
  const setLoads = (patch: Partial<BeamInput['loads']>) => set({ loads: { ...input.loads, ...patch } });
  const setSection = (patch: Partial<BeamInput['section']>) => set({ section: { ...input.section, ...patch } });
  const lastWind = useRef(1);
  const s = input.section;
  const sriLanka = input.na === 'sri-lanka' || (input.na === 'custom' && input.customNa?.loadArrangement === 'sri-lanka');

  return (
    <div className="ec2-form">
      <FieldGroup title="General" icon={<Icon name="general" />}>
        <SelectField
          label="National Annex"
          wide
          value={input.na}
          options={listProfiles().map((p) => ({ value: p.id, label: p.label, disabled: !p.available }))}
          onChange={(na: NaId) => set(na === 'custom'
            ? { na, customNa: input.customNa ?? customFrom(input.na === 'custom' || input.na === 'uk' ? getProfile('recommended') : getProfile(input.na), '') }
            : { na })}
        />
        <RadioGroup<BeamKind>
          legend="Beam type"
          name="beam-kind"
          value={form.kind}
          options={BEAM_KINDS.map((k) => ({ value: k, label: BEAM_KIND_LABELS[k] }))}
          onChange={(k) => onChange(switchBeamKind(form, k))}
        />
      </FieldGroup>

      <FieldGroup title="Cross-section" icon={<Icon name="geometry" />}>
        <RadioGroup<BeamShape>
          legend="Section"
          name="beam-shape"
          value={s.shape}
          options={SHAPES}
          onChange={(shape) => setSection(shape === 'rect' ? { shape } : { shape, hf: s.hf > 0 && s.hf < s.h ? s.hf : 150, b1: s.b1 > 0 ? s.b1 : 1000 })}
        />
        <NumberField label={BEAM_LABELS.bw} value={s.bw} min={100} max={1000} step={25} onChange={(bw) => setSection({ bw })} />
        <NumberField label={BEAM_LABELS.h} value={s.h} min={150} max={1500} step={25} onChange={(h) => setSection({ h })} />
        {s.shape !== 'rect' && (
          <>
            <NumberField label={BEAM_LABELS.hf} value={s.hf} min={50} step={5} hint="The slab cast with the beam." onChange={(hf) => setSection({ hf })} />
            <NumberField
              label={BEAM_LABELS.b1}
              value={s.b1}
              min={0}
              step={50}
              hint={s.shape === 'T' ? 'On each side: half the clear distance to the next beam web (Figure 5.3).' : 'Half the clear distance to the next beam web, on the one flange side.'}
              onChange={(b1) => setSection({ b1 })}
            />
          </>
        )}
      </FieldGroup>

      <FieldGroup title="Spans and supports" icon={<Icon name="geometry" />}>
        <Spans kind={form.kind} input={input} set={set} />
        {form.kind === 'continuous' && (
          <>
            {sriLanka && (
              <SelectField<SlOption>
                label="Load arrangement (Sri Lanka NA, 5.1.3)"
                wide
                value={input.slOption === 'a' ? 'a' : 'b'}
                options={SL_OPTIONS}
                hint="Option (c) is for slabs."
                onChange={(slOption) => set({ slOption })}
              />
            )}
            <NumberField label={BEAM_LABELS.delta} value={input.delta} optional min={0.7} max={1} step={0.05} hint="Optional moment redistribution (5.5). Leave empty for none." onChange={(v) => set({ delta: optional(v) })} />
          </>
        )}
      </FieldGroup>

      <FieldGroup title="Materials and durability" icon={<Icon name="materials" />}>
        <SelectField label="Concrete class" value={input.concrete} options={CONCRETE_CLASSES.map((c) => ({ value: c, label: c }))} onChange={(concrete) => set({ concrete })} />
        <NumberField label={BEAM_LABELS.fyk} value={input.fyk} min={400} max={600} step={10} onChange={(fyk) => set({ fyk })} />
        <SelectField<Exposure>
          label="Exposure class"
          wide
          value={input.exposure}
          options={(Object.keys(EXPOSURE_LABELS) as Exposure[]).map((e) => ({ value: e, label: EXPOSURE_LABELS[e] }))}
          onChange={(exposure) => set({ exposure })}
        />
        <SelectField<50 | 100>
          label="Design working life"
          value={input.workingLife}
          options={[{ value: 50, label: '50 years' }, { value: 100, label: '100 years' }]}
          onChange={(workingLife) => set({ workingLife })}
        />
        <CheckField label="Special quality control of concrete production" checked={input.qualityControl} onChange={(qualityControl) => set({ qualityControl })} />
        <NumberField label={BEAM_LABELS.fireCover} value={input.fireCover} optional min={0} step={5} hint="Optional. Fire design itself is not checked." onChange={(v) => set({ fireCover: optional(v) })} />
        <NumberField label={BEAM_LABELS.aggregate} value={input.aggregate} min={5} max={40} step={1} onChange={(aggregate) => set({ aggregate })} />
      </FieldGroup>

      <FieldGroup title="Loads (per metre run)" icon={<Icon name="loads" />}>
        <NumberField label={BEAM_LABELS.superimposedG} value={input.loads.superimposedG} min={0} step={0.5} hint="The slab, finishes and walls the beam carries. Its own weight is added for you." onChange={(superimposedG) => setLoads({ superimposedG })} />
        <SelectField<ImposedCategory>
          label="Use category (EN 1991-1-1 Table 6.1)"
          wide
          value={input.loads.category}
          options={IMPOSED_CATEGORIES.map((c) => ({ value: c, label: imposedLabel(c) }))}
          hint="Sets the combination factors ψ."
          onChange={(category) => setLoads({ category })}
        />
        <NumberField label={BEAM_LABELS.qk} value={input.loads.qk} min={0} step={0.5} hint="The floor imposed load times the width the beam carries." onChange={(qk) => setLoads({ qk })} />
        <CheckField
          label="Include a wind load"
          checked={input.loads.wk !== null}
          onChange={(on) => {
            if (!on && input.loads.wk !== null && Number.isFinite(input.loads.wk)) lastWind.current = input.loads.wk;
            setLoads({ wk: on ? lastWind.current : null });
          }}
        />
        {input.loads.wk !== null && (
          <NumberField label={BEAM_LABELS.wk} value={input.loads.wk} step={0.5} hint="+ pushes down on the beam, − lifts it (uplift)." onChange={(wk) => setLoads({ wk })} />
        )}
        <SelectField<'6.10' | '6.10ab'>
          label="ULS combination (EN 1990)"
          wide
          value={input.expression}
          options={[{ value: '6.10', label: 'Expression 6.10' }, { value: '6.10ab', label: 'Less favourable of 6.10a and 6.10b' }]}
          onChange={(expression) => set({ expression })}
        />
      </FieldGroup>

      <FieldGroup title="Reinforcement" icon={<Icon name="bars" />}>
        <RadioGroup<'auto' | 'manual'>
          legend="Bars and links"
          name="beam-bars"
          value={input.bars.mode}
          options={[{ value: 'auto', label: 'Choose bars for me' }, { value: 'manual', label: 'Enter my own bars' }]}
          onChange={(mode) => {
            if (mode === 'auto') return set({ bars: { mode: 'auto' } });
            const b = result.layout.bottom;
            const t = result.layout.top[0];
            const l = result.layout.links[0];
            set({
              bars: {
                mode: 'manual',
                bottom: { n: b.n || 3, dia: b.dia || 16 },
                top: { n: t?.n || 2, dia: t?.dia || 12 },
                link: { dia: l?.dia || 8, legs: l?.legs || 2, spacing: l?.spacing || 200 },
              },
            });
          }}
        />
        {input.bars.mode === 'manual' && (() => {
          const bars = input.bars;
          const setBars = (patch: Partial<typeof bars>) => set({ bars: { ...bars, ...patch } });
          return (
            <>
              <SubHead>Bottom bars</SubHead>
              <NumberField label="Bottom bars: number" value={bars.bottom.n} min={2} max={12} step={1} onChange={(n) => setBars({ bottom: { ...bars.bottom, n } })} />
              <SelectField label="Bottom bar diameter" value={bars.bottom.dia} options={diaOptions} onChange={(dia) => setBars({ bottom: { ...bars.bottom, dia } })} />
              <SubHead>Top bars (over the supports and full length)</SubHead>
              <NumberField label="Top bars: number" value={bars.top.n} min={2} max={12} step={1} onChange={(n) => setBars({ top: { ...bars.top, n } })} />
              <SelectField label="Top bar diameter" value={bars.top.dia} options={diaOptions} onChange={(dia) => setBars({ top: { ...bars.top, dia } })} />
              <SubHead>Links</SubHead>
              <SelectField label="Link diameter" value={bars.link.dia} options={LINK_DIAMETERS.map((d) => ({ value: d, label: `H${d}` }))} onChange={(dia) => setBars({ link: { ...bars.link, dia } })} />
              <SelectField label="Legs" value={bars.link.legs} options={LINK_LEGS.map((n) => ({ value: n, label: `${n} legs` }))} onChange={(legs) => setBars({ link: { ...bars.link, legs } })} />
              <NumberField label={BEAM_LABELS.linkSpacing} value={bars.link.spacing} min={50} step={25} onChange={(spacing) => setBars({ link: { ...bars.link, spacing } })} />
            </>
          );
        })()}
      </FieldGroup>

      <FieldGroup title="Serviceability" icon={<Icon name="service" />}>
        <CheckField label="The beam supports brittle partitions" checked={input.brittlePartitions} onChange={(brittlePartitions) => set({ brittlePartitions })} />
        <NumberField label={BEAM_LABELS.RH} value={input.creep.RH} min={20} max={100} step={5} onChange={(RH) => set({ creep: { ...input.creep, RH } })} />
        <NumberField label={BEAM_LABELS.t0} value={input.creep.t0} min={1} step={1} onChange={(t0) => set({ creep: { ...input.creep, t0 } })} />
      </FieldGroup>

      {input.na === 'custom' && input.customNa && (
        <FieldGroup title="National Annex values" icon={<Icon name="annex" />}>
          <CustomNaInputs value={input.customNa} beam onChange={(customNa) => set({ customNa })} />
        </FieldGroup>
      )}
    </div>
  );
}

function Spans({ kind, input, set }: { kind: BeamKind; input: BeamInput; set: (p: Partial<BeamInput>) => void }) {
  const n = input.clearSpans.length;
  const endOptions = (kind === 'continuous' ? (['pin', 'fixed', 'free'] as EndSupport[]) : (['pin', 'fixed'] as EndSupport[])).map((e) => ({ value: e, label: END_LABELS[e] }));
  const setSpan = (k: number, v: number) => set({ clearSpans: input.clearSpans.map((l, i) => (i === k ? v : l)) });
  const setWidth = (s: number, v: number) => set({ supportWidths: input.supportWidths.map((t, i) => (i === s ? v : t)) });
  const setEnd = (side: 'left' | 'right', e: EndSupport) => {
    const s = side === 'left' ? 0 : n;
    const widths = [...input.supportWidths];
    if (e === 'free') widths[s] = 0;
    else if (input.ends[side] === 'free') widths[s] = 300;
    set({ ends: { ...input.ends, [side]: e }, supportWidths: widths });
  };
  const resize = (m: number) => {
    const last = input.clearSpans[n - 1];
    const widths = Array.from({ length: m + 1 }, (_, s) => {
      if (s === 0) return input.supportWidths[0];
      if (s === m) return input.ends.right === 'free' ? 0 : input.supportWidths[n] || 300;
      return s < n ? input.supportWidths[s] : 300;
    });
    set({ clearSpans: Array.from({ length: m }, (_, k) => input.clearSpans[k] ?? last), supportWidths: widths });
  };
  const isFree = (s: number) => (s === 0 && input.ends.left === 'free') || (s === n && input.ends.right === 'free');
  const hasPin = input.ends.left === 'pin' || input.ends.right === 'pin';
  return (
    <>
      {kind === 'continuous' && (
        <SelectField label="Number of spans" value={n} options={[2, 3, 4, 5, 6].map((m) => ({ value: m, label: String(m) }))} onChange={resize} />
      )}
      {input.clearSpans.map((l, k) => (
        <NumberField key={`span-${k}`} label={beamSpanLabel(kind, k)} value={l} min={0} step={50} onChange={(v) => setSpan(k, v)} />
      ))}
      {kind === 'cantilever' ? (
        <p className="ec2-hint ec2-span-all">Fixed at support A and free at the tip. For a cantilever with a back span, choose Continuous and set an end to Free.</p>
      ) : (
        <>
          <SelectField label="Left end (support A)" value={input.ends.left} options={endOptions} onChange={(e) => setEnd('left', e)} />
          <SelectField label={`Right end (support ${String.fromCharCode(65 + n)})`} value={input.ends.right} options={endOptions} onChange={(e) => setEnd('right', e)} />
        </>
      )}
      {input.supportWidths.map((t, s) =>
        isFree(s) ? null : <NumberField key={`t-${s}`} label={beamSupportLabel(s)} value={t} min={0} step={25} onChange={(v) => setWidth(s, v)} />,
      )}
      {kind !== 'cantilever' && hasPin && (
        <CheckField
          label="Pinned ends are cast into their supports (top steel for partial fixity, 9.2.1.2(1))"
          checked={input.endFixityNotModelled}
          onChange={(endFixityNotModelled) => set({ endFixityNotModelled })}
        />
      )}
    </>
  );
}
