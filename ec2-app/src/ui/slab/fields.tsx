import { useEffect, useId, useState, type ReactNode } from 'react';

const sameNumber = (text: string, value: number | undefined) =>
  text.trim() === '' ? value === undefined || Number.isNaN(value) : Number(text) === value;

/** A number input that keeps what the student typed; an empty field reports NaN (an optional field's owner maps that to "not given"). */
export function NumberField({ label, value, onChange, optional = false, hint, min, max, step = 'any' }: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  optional?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
}) {
  const id = useId();
  const [text, setText] = useState(value === undefined || Number.isNaN(value) ? '' : String(value));
  useEffect(() => {
    setText((t) => (sameNumber(t, value) ? t : value === undefined || Number.isNaN(value) ? '' : String(value)));
  }, [value]);
  const empty = text.trim() === '';
  return (
    <div className="ec2-field">
      <label htmlFor={id}>{label}</label>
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
      {hint && <p className="ec2-hint" id={`${id}-hint`}>{hint}</p>}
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
      <label htmlFor={id}>{label}</label>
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
      {hint && <p className="ec2-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="ec2-field ec2-field--check">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

export function RadioGroup<T extends string>({ legend, value, options, onChange, name }: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  const id = useId();
  return (
    <fieldset className="ec2-radios">
      <legend>{legend}</legend>
      {options.map((o) => (
        <div key={o.value} className="ec2-radio">
          <input id={`${id}-${o.value}`} type="radio" name={`${name}-${id}`} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <label htmlFor={`${id}-${o.value}`}>{o.label}</label>
        </div>
      ))}
    </fieldset>
  );
}

export function FieldGroup({ title, children, open = true }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="ec2-fgroup" open={open}>
      <summary>{title}</summary>
      <div className="ec2-fgroup-body">{children}</div>
    </details>
  );
}
