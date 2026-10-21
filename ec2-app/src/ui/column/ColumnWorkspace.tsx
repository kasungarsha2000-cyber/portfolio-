import { useRef, useState, type ReactNode } from 'react';
import type { ColumnResult } from '../../engine/column/types';
import { exportInputs, importInputs } from '../../state/persist';
import { Icon } from '../icons';
import { ColumnInputs } from './ColumnInputs';
import { DEFAULT_COLUMN_FORM, normaliseColumnForm, type ColumnForm } from './form';

/** Column inputs on the left; the visuals and results (passed as children) on the right. */
export function ColumnWorkspace({ form, result, onChange, storageNotice = '', children }: {
  form: ColumnForm;
  result: ColumnResult;
  onChange: (f: ColumnForm) => void;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  children: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState('');

  const download = () => {
    const url = URL.createObjectURL(exportInputs(form, 'column'));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ec2-column-inputs.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Inputs exported as ec2-column-inputs.json.');
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    const r = await importInputs(file, 'column');
    if (!r.ok) return setNotice(r.message);
    const f = normaliseColumnForm(r.data);
    if (!f) return setNotice('This file does not contain column inputs.');
    onChange(f);
    setNotice(`Inputs imported from ${file.name}.`);
  };

  return (
    <section className="ec2-workspace" aria-label="Column design">
      <div className="ec2-inputs">
        <div className="ec2-inputs-head">
          <h2>Inputs</h2>
          <div className="ec2-toolbar">
            <button type="button" className="ec2-btn ec2-btn--quiet" onClick={download}><Icon name="download" size={16} />Export inputs</button>
            <button type="button" className="ec2-btn ec2-btn--quiet" onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />Import inputs</button>
            <button
              type="button"
              className="ec2-btn ec2-btn--quiet"
              onClick={() => {
                onChange(DEFAULT_COLUMN_FORM);
                setNotice('Inputs reset to the example.');
              }}
            >
              <Icon name="reset" size={16} />Reset to example
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          <p className="ec2-notice" role="status">{notice || storageNotice}</p>
        </div>
        <ColumnInputs form={form} result={result} onChange={onChange} />
      </div>
      <div className="ec2-side">{children}</div>
    </section>
  );
}
