import { useRef } from 'react';
import { IMPOSED_CATEGORIES, imposedLabel, imposedLoad } from '../../engine/actions/imposed';
import type { EndSupport } from '../../engine/analysis/beam';
import type { SlOption } from '../../engine/analysis/arrangements';
import { DIAMETERS } from '../../engine/design/bars';
import { EXPOSURE_LABELS } from '../../engine/durability/cover';
import { CONCRETE_CLASSES } from '../../engine/materials/concrete';
import { getProfile, listProfiles } from '../../engine/ndp';
import { customFrom } from '../../engine/ndp/custom';
import type { Exposure, ImposedCategory, NaId } from '../../engine/ndp/types';
import { suggestSpanType } from '../../engine/slab/twoWay';
import type { OneWaySlabInput, PanelEdge, SlabCommonInput, SlabResult, TwoWaySlabInput } from '../../engine/slab/types';
import { Icon } from '../icons';
import { CustomNaInputs } from './CustomNaInputs';
import { CheckField, FieldGroup, NumberField, RadioGroup, SelectField } from './fields';
import { activeInput, KIND_LABELS, LABELS, SLAB_KINDS, spanLabel, supportLabel, switchKind, type SlabForm, type SlabKind } from './form';

type Props = { form: SlabForm; result: SlabResult; onChange: (f: SlabForm) => void };

const optional = (v: number) => (Number.isNaN(v) ? undefined : v);
const END_LABELS: Record<EndSupport, string> = { pin: 'Pinned', fixed: 'Fixed (built in)', free: 'Free (cantilever)' };
const EDGE_LABELS: Record<PanelEdge, string> = { simple: 'Simply supported', continuous: 'Continuous', free: 'Free' };
const PARTITION_OPTIONS = [
  { value: 0, label: 'None (or allowed for in g_k)' },
  { value: 0.5, label: '0.5 kN/m² — partition weight ≤ 1.0 kN/m' },
  { value: 0.8, label: '0.8 kN/m² — partition weight ≤ 2.0 kN/m' },
  { value: 1.2, label: '1.2 kN/m² — partition weight ≤ 3.0 kN/m' },
] as const;
const SL_OPTIONS: { value: SlOption | 'auto'; label: string }[] = [
  { value: 'auto', label: 'Use (c) when allowed, otherwise (b)' },
  { value: 'a', label: '(a) Alternate and adjacent spans loaded' },
  { value: 'b', label: '(b) All spans, then alternate spans loaded' },
  { value: 'c', label: '(c) All spans loaded, support moments − 20 %' },
];
const diaOptions = DIAMETERS.map((d) => ({ value: d, label: `H${d}` }));

export function SlabInputs({ form, result, onChange }: Props) {
  const input = activeInput(form);
  const set = (patch: Partial<OneWaySlabInput> | Partial<TwoWaySlabInput>) =>
    onChange({ ...form, byKind: { ...form.byKind, [form.kind]: { ...input, ...patch } } });
  const setLoads = (patch: Partial<SlabCommonInput['loads']>) => set({ loads: { ...input.loads, ...patch } });
  const lastWind = useRef(0.5);

  return (
    <div className="ec2-form">
      <FieldGroup title="General" icon={<Icon name="general" />}>
        <SelectField
          label="National Annex"
          wide
          value={input.na}
          options={listProfiles().map((p) => ({ value: p.id, label: p.label, disabled: !p.available }))}
          onChange={(na: NaId) => set(na === 'custom'
            // the student's own annex starts from the one in use (or from what they entered before)
            ? { na, customNa: input.customNa ?? customFrom(input.na === 'custom' || input.na === 'uk' ? getProfile('recommended') : getProfile(input.na), '') }
            : { na })}
        />
        <RadioGroup<SlabKind>
          legend="Slab type"
          name="slab-kind"
          value={form.kind}
          options={SLAB_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
          onChange={(k) => onChange(switchKind(form, k))}
        />
      </FieldGroup>

      {input.na === 'custom' && input.customNa && (
        <FieldGroup title="National Annex values" note="entered by you" icon={<Icon name="annex" />}>
          <CustomNaInputs value={input.customNa} onChange={(customNa) => set({ customNa })} />
        </FieldGroup>
      )}

      <FieldGroup title="Geometry" icon={<Icon name="geometry" />}>
        <NumberField label={LABELS.h} value={input.h} min={60} max={600} step={5} onChange={(h) => set({ h })} />
        {form.kind === 'two-way'
          ? <TwoWayGeometry form={form} input={input as TwoWaySlabInput} set={set} onChange={onChange} />
          : <OneWayGeometry kind={form.kind} input={input as OneWaySlabInput} set={set} />}
      </FieldGroup>

      <FieldGroup title="Materials and durability" icon={<Icon name="materials" />}>
        <SelectField label="Concrete class" value={input.concrete} options={CONCRETE_CLASSES.map((c) => ({ value: c, label: c }))} onChange={(concrete) => set({ concrete })} />
        <NumberField label={LABELS.fyk} value={input.fyk} min={400} max={600} step={10} onChange={(fyk) => set({ fyk })} />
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
        <NumberField label={LABELS.fireCover} value={input.fireCover} optional min={0} step={5} hint="Optional. Fire design itself is not checked." onChange={(v) => set({ fireCover: optional(v) })} />
        <NumberField label={LABELS.aggregate} value={input.aggregate} min={5} max={40} step={1} onChange={(aggregate) => set({ aggregate })} />
      </FieldGroup>

      <FieldGroup title="Loads" icon={<Icon name="loads" />}>
        <NumberField label={LABELS.superimposedG} value={input.loads.superimposedG} min={0} step={0.1} hint="Finishes, services and ceilings. The slab self-weight is added for you." onChange={(superimposedG) => setLoads({ superimposedG })} />
        <SelectField<ImposedCategory>
          label="Use category (EN 1991-1-1 Table 6.1)"
          wide
          value={input.loads.category}
          options={IMPOSED_CATEGORIES.map((c) => ({ value: c, label: imposedLabel(c) }))}
          onChange={(category) => setLoads({ category, qk: imposedLoad(category).value.qk })}
        />
        <NumberField label={LABELS.qk} value={input.loads.qk} min={0} step={0.1} hint="Set to the recommended value when you pick a category; you can change it." onChange={(qk) => setLoads({ qk })} />
        <SelectField
          label="Movable partitions (6.3.1.2(8))"
          wide
          value={input.loads.partitions}
          options={PARTITION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          onChange={(partitions) => setLoads({ partitions })}
        />
        <CheckField
          label="Include a wind pressure"
          checked={input.loads.wk !== null}
          onChange={(on) => {
            if (!on && input.loads.wk !== null && Number.isFinite(input.loads.wk)) lastWind.current = input.loads.wk;
            setLoads({ wk: on ? lastWind.current : null });
          }}
        />
        {input.loads.wk !== null && (
          <NumberField label={LABELS.wk} value={input.loads.wk} step={0.1} hint="+ pushes down on the slab, − lifts it (uplift)." onChange={(wk) => setLoads({ wk })} />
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
          legend="Bars"
          name="bars"
          value={input.bars.mode}
          options={[{ value: 'auto', label: 'Choose bars for me' }, { value: 'manual', label: 'Enter my own bars' }]}
          onChange={(mode) => {
            if (mode === 'auto') return set({ bars: { mode: 'auto' } });
            const b = result.layout.bottom;
            const t = result.layout.top[0];
            set({ bars: { mode: 'manual', dia: b.dia || 10, spacing: b.spacing || 200, topDia: t?.dia || b.dia || 10, topSpacing: t?.spacing || b.spacing || 200 } });
          }}
        />
        {input.bars.mode === 'manual' && (() => {
          const bars = input.bars;
          const setBars = (patch: Partial<typeof bars>) => set({ bars: { ...bars, ...patch } });
          return (
            <>
              <SelectField label={form.kind === 'two-way' ? 'Bottom bars, both directions' : 'Bottom bar diameter'} value={bars.dia} options={diaOptions} onChange={(dia) => setBars({ dia })} />
              <NumberField label={LABELS.barSpacing} value={bars.spacing} min={50} step={25} onChange={(spacing) => setBars({ spacing })} />
              <SelectField label="Top bar diameter" value={bars.topDia} options={diaOptions} onChange={(topDia) => setBars({ topDia })} />
              <NumberField label={LABELS.topSpacing} value={bars.topSpacing} min={50} step={25} onChange={(topSpacing) => setBars({ topSpacing })} />
            </>
          );
        })()}
      </FieldGroup>

      <FieldGroup title="Serviceability" icon={<Icon name="service" />}>
        <CheckField label="The slab supports brittle partitions" checked={input.brittlePartitions} onChange={(brittlePartitions) => set({ brittlePartitions })} />
        <NumberField label={LABELS.RH} value={input.creep.RH} min={20} max={100} step={5} onChange={(RH) => set({ creep: { ...input.creep, RH } })} />
        <NumberField label={LABELS.t0} value={input.creep.t0} min={1} step={1} onChange={(t0) => set({ creep: { ...input.creep, t0 } })} />
      </FieldGroup>
    </div>
  );
}

function OneWayGeometry({ kind, input, set }: { kind: SlabKind; input: OneWaySlabInput; set: (p: Partial<OneWaySlabInput>) => void }) {
  const n = input.clearSpans.length;
  const endOptions = (kind === 'continuous' ? (['pin', 'fixed', 'free'] as EndSupport[]) : (['pin', 'fixed'] as EndSupport[])).map((e) => ({ value: e, label: END_LABELS[e] }));
  const setSpan = (k: number, v: number) => set({ clearSpans: input.clearSpans.map((l, i) => (i === k ? v : l)) });
  const setWidth = (s: number, v: number) => set({ supportWidths: input.supportWidths.map((t, i) => (i === s ? v : t)) });
  const setEnd = (side: 'left' | 'right', e: EndSupport) => {
    const s = side === 'left' ? 0 : n;
    const widths = [...input.supportWidths];
    if (e === 'free') widths[s] = 0;
    else if (input.ends[side] === 'free') widths[s] = 200;
    set({ ends: { ...input.ends, [side]: e }, supportWidths: widths });
  };
  const resize = (m: number) => {
    const last = input.clearSpans[n - 1];
    const widths = Array.from({ length: m + 1 }, (_, s) => {
      if (s === 0) return input.supportWidths[0];
      if (s === m) return input.ends.right === 'free' ? 0 : input.supportWidths[n] || 200;
      return s < n ? input.supportWidths[s] : 200;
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
        <NumberField key={`span-${k}`} label={spanLabel(kind, k)} value={l} min={0} step={50} onChange={(v) => setSpan(k, v)} />
      ))}
      {kind === 'cantilever' ? (
        <p className="ec2-hint ec2-span-all">Fixed at support A and free at the tip. For a cantilever with a back span, choose One-way, continuous and set an end to Free.</p>
      ) : (
        <>
          <SelectField label="Left end (support A)" value={input.ends.left} options={endOptions} onChange={(e) => setEnd('left', e)} />
          <SelectField label={`Right end (support ${String.fromCharCode(65 + n)})`} value={input.ends.right} options={endOptions} onChange={(e) => setEnd('right', e)} />
        </>
      )}
      {input.supportWidths.map((t, s) =>
        isFree(s) ? null : <NumberField key={`t-${s}`} label={supportLabel(s)} value={t} min={0} step={25} onChange={(v) => setWidth(s, v)} />,
      )}
      {kind !== 'cantilever' && hasPin && (
        <CheckField
          label="Pinned ends are cast into their supports (top steel for partial fixity, 9.3.1.2(2))"
          checked={input.endFixityNotModelled}
          onChange={(endFixityNotModelled) => set({ endFixityNotModelled })}
        />
      )}
      {kind === 'continuous' && (
        <>
          {(input.na === 'sri-lanka' || (input.na === 'custom' && input.customNa?.loadArrangement === 'sri-lanka')) && (
            <>
              <SelectField<SlOption | 'auto'>
                label="Load arrangement (Sri Lanka NA, 5.1.3)"
          wide
                value={input.slOption ?? 'auto'}
                options={SL_OPTIONS}
                onChange={(o) => set({ slOption: o === 'auto' ? undefined : o })}
              />
              <NumberField label={LABELS.slabWidth} value={input.slabWidth} min={0} step={100} hint="Gives the bay area used by option (c)." onChange={(slabWidth) => set({ slabWidth })} />
            </>
          )}
          <NumberField label={LABELS.delta} value={input.delta} optional min={0.7} max={1} step={0.05} hint="Optional moment redistribution (5.5). Leave empty for none." onChange={(v) => set({ delta: optional(v) })} />
        </>
      )}
    </>
  );
}

function TwoWayGeometry({ form, input, set, onChange }: {
  form: SlabForm;
  input: TwoWaySlabInput;
  set: (p: Partial<TwoWaySlabInput>) => void;
  onChange: (f: SlabForm) => void;
}) {
  const edgeOptions = (['simple', 'continuous', 'free'] as PanelEdge[]).map((e) => ({ value: e, label: EDGE_LABELS[e] }));
  const setEdge = (e: keyof TwoWaySlabInput['edges'], v: PanelEdge) => set({ edges: { ...input.edges, [e]: v } });
  const valid = input.lxClear > 0 && input.lyClear > 0;
  const hint = valid ? suggestSpanType(input.lxClear, input.lyClear) : null;
  const asOneWay = () => {
    const g = switchKind(form, 'single');
    onChange({ ...g, byKind: { ...g.byKind, single: { ...g.byKind.single, h: input.h, clearSpans: [Math.min(input.lxClear, input.lyClear)] } } });
  };
  return (
    <>
      <NumberField label={LABELS.lxClear} value={input.lxClear} min={0} step={50} onChange={(lxClear) => set({ lxClear })} />
      <NumberField label={LABELS.lyClear} value={input.lyClear} min={0} step={50} onChange={(lyClear) => set({ lyClear })} />
      <NumberField label={LABELS.supportWidth} value={input.supportWidth} min={0} step={25} onChange={(supportWidth) => set({ supportWidth })} />
      {hint && (
        <div className={`ec2-suggest ec2-span-all${hint.type === 'one-way' ? ' is-warn' : ''}`}>
          <p>{hint.reason}</p>
          {hint.type === 'one-way' && <button type="button" className="ec2-btn ec2-btn--quiet" onClick={asOneWay}>Design it as a one-way slab</button>}
        </div>
      )}
      <SelectField label="Edge at x = 0 (left)" value={input.edges.left} options={edgeOptions} onChange={(v) => setEdge('left', v)} />
      <SelectField label="Edge at x = l_x (right)" value={input.edges.right} options={edgeOptions} onChange={(v) => setEdge('right', v)} />
      <SelectField label="Edge at y = 0 (bottom)" value={input.edges.bottom} options={edgeOptions} onChange={(v) => setEdge('bottom', v)} />
      <SelectField label="Edge at y = l_y (top)" value={input.edges.top} options={edgeOptions} onChange={(v) => setEdge('top', v)} />
    </>
  );
}
