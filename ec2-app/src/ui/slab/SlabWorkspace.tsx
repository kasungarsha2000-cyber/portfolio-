import { useRef, useState, type ReactNode } from 'react';
import type { SlabResult } from '../../engine/slab/types';
import { exportInputs, importInputs } from '../../state/persist';
import { DEFAULT_FORM, normaliseForm, type SlabForm } from './form';
import { Icon } from '../icons';
import { SlabInputs } from './SlabInputs';

/** Inputs on the left; the visuals and results (passed as children) on the right. */
export function SlabWorkspace({ form, result, onChange, storageNotice = '', children }: {
  form: SlabForm;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  result: SlabResult;
  onChange: (f: SlabForm) => void;
  children: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState('');

  const download = () => {
    const url = URL.createObjectURL(exportInputs(form, 'slab'));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ec2-slab-inputs.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Inputs exported as ec2-slab-inputs.json.');
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    const r = await importInputs(file, 'slab');
    if (!r.ok) return setNotice(r.message);
    const f = normaliseForm(r.data);
    if (!f) return setNotice('This file does not contain slab inputs.');
    onChange(f);
    setNotice(`Inputs imported from ${file.name}.`);
  };

  return (
    <section className="ec2-workspace" aria-label="Slab design">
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
                onChange({ ...DEFAULT_FORM, kind: form.kind });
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
        <SlabInputs form={form} result={result} onChange={onChange} />
      </div>
      <div className="ec2-side">{children}</div>
    </section>
  );
}
