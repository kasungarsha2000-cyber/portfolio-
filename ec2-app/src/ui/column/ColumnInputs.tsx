import { Fragment, useRef } from 'react';
import { IMPOSED_CATEGORIES, imposedLabel } from '../../engine/actions/imposed';
import { COLUMN_EXAMPLES } from '../../engine/column/examples';
import type { AxisRestraint, ColumnAxis, ColumnInput, ColumnLoading, ColumnResult, Fig57 } from '../../engine/column/types';
import { fig57Label } from '../../engine/column/slenderness';
import { COLUMN_DIAMETERS, COLUMN_LINK_DIAMETERS, FIG57_CASES } from '../../engine/column/validate';
import { EXPOSURE_LABELS } from '../../engine/durability/cover';
import { CONCRETE_CLASSES } from '../../engine/materials/concrete';
import { getProfile, listProfiles } from '../../engine/ndp';
import { customFrom } from '../../engine/ndp/custom';
import type { Exposure, ImposedCategory, NaId } from '../../engine/ndp/types';
import { Icon } from '../icons';
import { CustomNaInputs } from '../slab/CustomNaInputs';
import { CheckField, FieldGroup, NumberField, SelectField, SubHead, RadioGroup } from '../slab/fields';
import { charMomentLabel, COLUMN_LABELS, kLabel, momentLabel, type ColumnForm } from './form';

type Props = { form: ColumnForm; result: ColumnResult; onChange: (f: ColumnForm) => void };

const optional = (v: number) => (Number.isNaN(v) ? undefined : v);
const AXIS_NOTE: Record<ColumnAxis, string> = {
  z: 'Bending about z acts across the depth h (EN 1992-1-1 Figure 5.8).',
  y: 'Bending about y acts across the width b.',
};

export function ColumnInputs({ form: input, result, onChange }: Props) {
  const set = (patch: Partial<ColumnInput>) => onChange({ ...input, ...patch });
  const setRestraint = (ax: ColumnAxis, r: AxisRestraint) => set({ restraint: { ...input.restraint, [ax]: r } });
  type Char = Extract<ColumnLoading, { mode: 'characteristic' }>;
  const exampleLoads = COLUMN_EXAMPLES.characteristic.loading as Char;
  // the characteristic loads are kept while design values are shown, so switching back restores them
  const lastChar = useRef<Char>(input.loading?.mode === 'characteristic' ? input.loading : exampleLoads);
  const charLoads = input.loading?.mode === 'characteristic' ? input.loading : null;
  if (charLoads) lastChar.current = charLoads;
  const setChar = (patch: Partial<Char>) => set({ loading: { ...(charLoads ?? lastChar.current), ...patch } });
  const setCharMoment = (ax: ColumnAxis, patch: Partial<Char['moments']['z']>) => {
    const c = charLoads ?? lastChar.current;
    setChar({ moments: { ...c.moments, [ax]: { ...c.moments[ax], ...patch } } });
  };
  const setMoment = (ax: ColumnAxis, patch: Partial<ColumnInput['moments']['z']>) => set({ moments: { ...input.moments, [ax]: { ...input.moments[ax], ...patch } } });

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
        <p className="ec2-hint ec2-span-all">A rectangular column between two floors, designed by the nominal curvature method (5.8.8) from the design actions of your frame analysis.</p>
      </FieldGroup>

      <FieldGroup title="Cross-section and height" icon={<Icon name="geometry" />}>
        <NumberField label={COLUMN_LABELS.b} value={input.b} min={150} max={2000} step={25} onChange={(b) => set({ b })} />
        <NumberField label={COLUMN_LABELS.h} value={input.h} min={150} max={2000} step={25} hint="The side across which the main moment M_z bends the column." onChange={(h) => set({ h })} />
        <NumberField label={COLUMN_LABELS.l} value={input.l} min={500} max={20000} step={50} hint="Between the end restraints (floor to soffit)." onChange={(l) => set({ l })} />
      </FieldGroup>

      <FieldGroup title="End restraints" icon={<Icon name="geometry" />}>
        {(['z', 'y'] as const).map((ax) => {
          const r = input.restraint[ax];
          return (
            <Fragment key={ax}>
              <SubHead>About {ax}</SubHead>
              <SelectField<'k' | 'figure'>
                label={`End restraint about ${ax}`}
                wide
                value={r.mode}
                options={[{ value: 'k', label: 'From k₁ and k₂ (5.15 braced, 5.16 unbraced)' }, { value: 'figure', label: 'A Figure 5.7 case' }]}
                hint={AXIS_NOTE[ax]}
                onChange={(mode) => setRestraint(ax, mode === 'k' ? { mode: 'k', braced: true, k1: 0.6, k2: 0.6 } : { mode: 'figure', case: 'a' })}
              />
              {r.mode === 'k' ? (
                <>
                  <CheckField label={`Braced about ${ax} (the ends do not sway)`} checked={r.braced} onChange={(braced) => setRestraint(ax, { ...r, braced })} />
                  <NumberField label={kLabel(ax, 1)} value={r.k1} min={0} step={0.05} hint="Relative flexibility of the restraint at the top: 0 rigid, large for a pin; 0.1 is the least used." onChange={(k1) => setRestraint(ax, { ...r, k1 })} />
                  <NumberField label={kLabel(ax, 2)} value={r.k2} min={0} step={0.05} hint="The same at the bottom." onChange={(k2) => setRestraint(ax, { ...r, k2 })} />
                </>
              ) : (
                <SelectField<Fig57>
                  label={`Figure 5.7 case about ${ax}`}
                  wide
                  value={r.case}
                  options={FIG57_CASES.map((c) => ({ value: c, label: fig57Label(c) }))}
                  onChange={(c) => setRestraint(ax, { mode: 'figure', case: c })}
                />
              )}
            </Fragment>
          );
        })}
      </FieldGroup>

      <FieldGroup title="Actions" icon={<Icon name="loads" />}>
        <RadioGroup<'characteristic' | 'design'>
          legend="How the actions are given"
          name="column-actions"
          value={charLoads ? 'characteristic' : 'design'}
          options={[{ value: 'characteristic', label: 'Characteristic loads (the tool combines them)' }, { value: 'design', label: 'Design values (my own combination)' }]}
          onChange={(mode) => set({ loading: mode === 'characteristic' ? lastChar.current : { mode: 'design' } })}
        />
        {charLoads ? (
          <>
            <NumberField label={COLUMN_LABELS.Gk} value={charLoads.Gk} min={0} step={10} hint="From the floors and walls above." onChange={(Gk) => setChar({ Gk })} />
            <CheckField label="Add the column's own weight (25 kN/m³)" checked={charLoads.selfWeight} onChange={(selfWeight) => setChar({ selfWeight })} />
            <NumberField label={COLUMN_LABELS.Qk} value={charLoads.Qk} min={0} step={10} onChange={(Qk) => setChar({ Qk })} />
            <SelectField<ImposedCategory>
              label="Use category (EN 1991-1-1 Table 6.1)"
              wide
              value={charLoads.category}
              options={IMPOSED_CATEGORIES.map((c) => ({ value: c, label: imposedLabel(c) }))}
              hint="Sets the combination factors ψ₀ and ψ₂."
              onChange={(category) => setChar({ category })}
            />
            <SelectField<'6.10' | '6.10ab'>
              label="ULS combination (EN 1990)"
              wide
              value={charLoads.expression}
              options={[{ value: '6.10', label: 'Expression 6.10' }, { value: '6.10ab', label: 'Less favourable of 6.10a and 6.10b' }]}
              onChange={(expression) => setChar({ expression })}
            />
            {(['z', 'y'] as const).map((ax) => (
              <Fragment key={ax}>
                <SubHead>Characteristic end moments about {ax}</SubHead>
                <NumberField label={charMomentLabel(ax, 'G', 'top')} value={charLoads.moments[ax].gTop} step={1} onChange={(gTop) => setCharMoment(ax, { gTop })} />
                <NumberField label={charMomentLabel(ax, 'G', 'bottom')} value={charLoads.moments[ax].gBottom} step={1} onChange={(gBottom) => setCharMoment(ax, { gBottom })} />
                <NumberField label={charMomentLabel(ax, 'Q', 'top')} value={charLoads.moments[ax].qTop} step={1} onChange={(qTop) => setCharMoment(ax, { qTop })} />
                <NumberField label={charMomentLabel(ax, 'Q', 'bottom')} value={charLoads.moments[ax].qBottom} step={1} hint="The same sign as the top moment when both give tension on the same side." onChange={(qBottom) => setCharMoment(ax, { qBottom })} />
              </Fragment>
            ))}
          </>
        ) : (
          <>
        <NumberField label={COLUMN_LABELS.NEd} value={input.NEd} min={0} step={10} hint="Compression, from your own combination of the loads, including the column's own weight." onChange={(NEd) => set({ NEd })} />
        {(['z', 'y'] as const).map((ax) => (
          <Fragment key={ax}>
            <SubHead>First order end moments about {ax}</SubHead>
            <NumberField label={momentLabel(ax, 'top')} value={input.moments[ax].top} step={1} onChange={(top) => setMoment(ax, { top })} />
            <NumberField label={momentLabel(ax, 'bottom')} value={input.moments[ax].bottom} step={1} hint="The same sign as the top moment when both give tension on the same side (single curvature)." onChange={(bottom) => setMoment(ax, { bottom })} />
          </Fragment>
        ))}
        <NumberField label={COLUMN_LABELS.qpRatio} value={input.qpRatio} min={0} max={1} step={0.05} hint="For the effective creep ratio (5.19); about 0.6 to 0.7 in usual buildings." onChange={(qpRatio) => set({ qpRatio })} />
          </>
        )}
      </FieldGroup>

      <FieldGroup title="Materials and durability" icon={<Icon name="materials" />}>
        <SelectField label="Concrete class" value={input.concrete} options={CONCRETE_CLASSES.map((c) => ({ value: c, label: c }))} onChange={(concrete) => set({ concrete })} />
        <NumberField label={COLUMN_LABELS.fyk} value={input.fyk} min={400} max={600} step={10} onChange={(fyk) => set({ fyk })} />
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
        <NumberField label={COLUMN_LABELS.fireCover} value={input.fireCover} optional min={0} step={5} hint="Optional. Fire design itself is not checked." onChange={(v) => set({ fireCover: optional(v) })} />
        <NumberField label={COLUMN_LABELS.aggregate} value={input.aggregate} min={5} max={40} step={1} onChange={(aggregate) => set({ aggregate })} />
        <NumberField label={COLUMN_LABELS.RH} value={input.creep.RH} min={20} max={100} step={5} onChange={(RH) => set({ creep: { ...input.creep, RH } })} />
        <NumberField label={COLUMN_LABELS.t0} value={input.creep.t0} min={1} step={1} onChange={(t0) => set({ creep: { ...input.creep, t0 } })} />
      </FieldGroup>

      <FieldGroup title="Reinforcement" icon={<Icon name="bars" />}>
        <RadioGroup<'auto' | 'manual'>
          legend="Bars and links"
          name="column-bars"
          value={input.bars.mode}
          options={[{ value: 'auto', label: 'Choose bars for me' }, { value: 'manual', label: 'Enter my own bars' }]}
          onChange={(mode) => {
            if (mode === 'auto') return set({ bars: { mode: 'auto' } });
            const L = result.layout;
            set({ bars: { mode: 'manual', dia: L.bars.dia || 16, nb: L.bars.nb || 2, nh: L.bars.nh || 2, link: { dia: L.link.dia || 8, spacing: L.link.spacing || 200 } } });
          }}
        />
        {input.bars.mode === 'manual' && (() => {
          const bars = input.bars;
          const setBars = (patch: Partial<typeof bars>) => set({ bars: { ...bars, ...patch } });
          return (
            <>
              <SelectField label="Bar diameter" value={bars.dia} options={COLUMN_DIAMETERS.map((d) => ({ value: d, label: `H${d}` }))} onChange={(dia) => setBars({ dia })} />
              <NumberField label="Bars on each b-face (corners included)" value={bars.nb} min={2} max={12} step={1} onChange={(nb) => setBars({ nb })} />
              <NumberField label="Bars on each h-face (corners included)" value={bars.nh} min={2} max={12} step={1} onChange={(nh) => setBars({ nh })} />
              <SelectField label="Link diameter" value={bars.link.dia} options={COLUMN_LINK_DIAMETERS.map((d) => ({ value: d, label: `H${d}` }))} onChange={(dia) => setBars({ link: { ...bars.link, dia } })} />
              <NumberField label={COLUMN_LABELS.linkSpacing} value={bars.link.spacing} min={50} max={400} step={25} hint="Closed to 0.6 of the limit near the floors and over the lap for you." onChange={(spacing) => setBars({ link: { ...bars.link, spacing } })} />
            </>
          );
        })()}
      </FieldGroup>

      {input.na === 'custom' && input.customNa && (
        <FieldGroup title="National Annex values" icon={<Icon name="annex" />}>
          <CustomNaInputs value={input.customNa} column onChange={(customNa) => set({ customNa })} />
        </FieldGroup>
      )}
    </div>
  );
}
