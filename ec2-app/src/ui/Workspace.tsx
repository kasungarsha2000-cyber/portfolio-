import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { exportInputs, importInputs } from '../state/persist';
import { Icon } from './icons';

type Member = 'slab' | 'beam' | 'column';

/**
 * Keeps the model in view beside the inputs without a scrollbar of its own: it sticks under the site header when it fits
 * the screen, and when it is taller it scrolls with the page until its bottom shows, then sticks there.
 */
function useStickyTop(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const header = parseFloat(getComputedStyle(el).getPropertyValue('--ec2-top')) || 88;
      el.style.top = `${Math.min(header + 8, window.innerHeight - el.offsetHeight - 16)}px`;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [ref]);
}

/**
 * The design bench: the input sheet on the left and, beside it, the live model (passed as `preview`) that redraws as the
 * inputs change. The toolbar exports, imports and resets the inputs of this member.
 */
export function Workspace<F>({ member, form, onChange, reset, normalise, storageNotice = '', preview, children }: {
  member: Member;
  form: F;
  onChange: (f: F) => void;
  /** the example inputs to go back to */
  reset: () => F;
  /** the inputs read from an imported file, or null when they are not inputs for this member */
  normalise: (raw: unknown) => F | null;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  preview: ReactNode;
  /** the input groups */
  children: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState('');
  useStickyTop(side);
  const fileName = `ec2-${member}-inputs.json`;

  const download = () => {
    const url = URL.createObjectURL(exportInputs(form, member));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`Inputs exported as ${fileName}.`);
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    const r = await importInputs(file, member);
    if (!r.ok) return setNotice(r.message);
    const f = normalise(r.data);
    if (!f) return setNotice(`This file does not contain ${member} inputs.`);
    onChange(f);
    setNotice(`Inputs imported from ${file.name}.`);
  };

  return (
    <section className="ec2-bench" aria-label={`${member[0].toUpperCase()}${member.slice(1)} design`}>
      <div className="ec2-inputs">
        <div className="ec2-inputs-head">
          <div className="ec2-inputs-title">
            <h2>Inputs</h2>
            <p>The model and every check update as you type.</p>
          </div>
          <div className="ec2-toolbar">
            <button type="button" className="ec2-tool" onClick={download} title="Save these inputs to a file">
              <Icon name="download" size={16} /><span>Export inputs</span>
            </button>
            <button type="button" className="ec2-tool" onClick={() => fileRef.current?.click()} title="Load inputs from a file">
              <Icon name="upload" size={16} /><span>Import inputs</span>
            </button>
            <button
              type="button"
              className="ec2-tool"
              title="Go back to the worked example"
              onClick={() => {
                onChange(reset());
                setNotice('Inputs reset to the example.');
              }}
            >
              <Icon name="reset" size={16} /><span>Reset to example</span>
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
        {children}
      </div>
      <div className="ec2-bench-side" ref={side}>{preview}</div>
    </section>
  );
}
