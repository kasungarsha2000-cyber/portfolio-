import { useEffect, useId, useState, type ReactNode } from 'react';
import { Rich } from '../Rich';

const sameNumber = (text: string, value: number | undefined) =>
  text.trim() === '' ? value === undefined || Number.isNaN(value) : Number(text) === value;

const UNIT = /^(.*?)\s*\((mm|m|MPa|GPa|kN\/m²|kN\/m|%|days|years)\)$/;

/** "Thickness h (mm)" → the name shown as the label and the unit shown inside the box (still read out with the label). */
function splitUnit(label: string): { name: string; unit?: string } {
  const m = UNIT.exec(label);
  return m ? { name: m[1], unit: m[2] } : { name: label };
}

/** A number input that keeps what the student typed; an empty field reports NaN (an optional field's owner maps that to "not given"). */
export function NumberField({ label, value, onChange, optional = false, hint, min, max, step = 'any', compact = false }: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  optional?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
  /** a narrow field in a dense grid (the National Annex values) */
  compact?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(value === undefined || Number.isNaN(value) ? '' : String(value));
  useEffect(() => {
    setText((t) => (sameNumber(t, value) ? t : value === undefined || Number.isNaN(value) ? '' : String(value)));
  }, [value]);
  const empty = text.trim() === '';
  const { name, unit } = splitUnit(label);
  return (
    <div className={compact ? 'ec2-field ec2-field--compact' : 'ec2-field'}>
      <label htmlFor={id}>
        <Rich text={name} />
        {unit && <span className="ec2-visually-hidden"> ({unit})</span>}
        {optional && <span className="ec2-optional">optional</span>}
      </label>
      <div className="ec2-input">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          aria-invalid={!optional && empty ? true : undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            setText(e.target.value);
            const t = e.target.value.trim();
            onChange(t === '' ? NaN : Number(t));
          }}
        />
        {unit && <span className="ec2-unit" aria-hidden="true">{unit}</span>}
      </div>
      {hint && <p className="ec2-hint" id={`${id}-hint`}><Rich text={hint} /></p>}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, hint }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="ec2-field ec2-span-all">
      <label htmlFor={id}>{label}</label>
      <div className="ec2-input">
        <input id={id} type="text" value={value} placeholder={placeholder} maxLength={80} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
      </div>
      {hint && <p className="ec2-hint" id={`${id}-hint`}><Rich text={hint} /></p>}
    </div>
  );
}

export function SelectField<T extends string | number>({ label, value, options, onChange, hint, wide = false }: {
  label: string;
  /** take the full row (long option labels) */
  wide?: boolean;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className={wide ? 'ec2-field ec2-span-all' : 'ec2-field'}>
      <label htmlFor={id}><Rich text={label} /></label>
      <div className="ec2-input ec2-input--select">
        <select
          id={id}
          value={String(value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            const o = options.find((x) => String(x.value) === e.target.value);
            if (o) onChange(o.value);
          }}
        >
          {options.map((o) => (
            <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>{o.label}</option>
          ))}
        </select>
      </div>
      {hint && <p className="ec2-hint" id={`${id}-hint`}><Rich text={hint} /></p>}
    </div>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="ec2-field ec2-field--check">
      <input id={id} type="checkbox" className="ec2-switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id}><Rich text={label} /></label>
    </div>
  );
}

/**
 * One choice from a few. Options with a sketch (an SVG path on a 48 × 28 grid) show as tiles; plain options as a
 * segmented control.
 */
export function RadioGroup<T extends string>({ legend, value, options, onChange, name }: {
  legend: string;
  value: T;
  options: { value: T; label: string; sketch?: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  const id = useId();
  const tiles = options.some((o) => o.sketch);
  return (
    <fieldset className={tiles ? 'ec2-radios ec2-radios--tiles' : 'ec2-radios'} style={tiles ? undefined : { ['--n' as string]: options.length }}>
      <legend>{legend}</legend>
      <div className="ec2-radios-set">
        {options.map((o) => (
          <div key={o.value} className="ec2-radio">
            <input id={`${id}-${o.value}`} type="radio" name={`${name}-${id}`} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <label htmlFor={`${id}-${o.value}`}>
              {o.sketch && (
                <svg viewBox="0 0 48 28" width="48" height="28" aria-hidden="true" focusable="false" className="ec2-radio-sketch">
                  <path d={o.sketch} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span>{o.label}</span>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

/** A numbered step of the input sheet that folds away; the steps are counted in CSS. */
export function FieldGroup({ title, children, open = true, note }: { title: string; children: ReactNode; open?: boolean; note?: string }) {
  return (
    <details className="ec2-fgroup" open={open}>
      <summary>
        <span className="ec2-fgroup-step" aria-hidden="true" />
        <span className="ec2-fgroup-title">{title}</span>
        {note && <span className="ec2-fgroup-note">{note}</span>}
      </summary>
      <div className="ec2-fgroup-body">{children}</div>
    </details>
  );
}

/** A small heading inside a field group's grid. */
export const SubHead = ({ children }: { children: ReactNode }) => <h4 className="ec2-subhead ec2-span-all">{children}</h4>;
