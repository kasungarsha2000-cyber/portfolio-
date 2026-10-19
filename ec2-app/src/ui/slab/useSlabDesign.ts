import { useEffect, useRef, useState } from 'react';
import type { SlabResult } from '../../engine/slab/types';
import { readSaved, saveInputs } from '../../state/persist';
import { DEFAULT_FORM, normaliseForm, runDesign, type SlabForm } from './form';

export const STORAGE_KEY = 'ec2-design-studio:slab';
const DEBOUNCE_MS = 150;
export const UNREADABLE_NOTICE = 'Your saved inputs could not be read, so the example was loaded.';
export const BLOCKED_NOTICE = 'This browser is blocking storage, so your inputs will not be kept when you leave the page. Use Export inputs to keep a copy.';

/** Form state plus the engine result, recalculated 150 ms after the last change and saved in this browser. */
export function useSlabDesign(): { form: SlabForm; setForm: (f: SlabForm) => void; result: SlabResult; notice: string } {
  const [initial] = useState(() => {
    const saved = readSaved(STORAGE_KEY);
    let form = DEFAULT_FORM;
    let notice = '';
    if (saved.status === 'ok') {
      const f = normaliseForm(saved.data);
      if (f) form = f;
      else notice = UNREADABLE_NOTICE;
    } else if (saved.status === 'corrupt') notice = UNREADABLE_NOTICE;
    else if (saved.status === 'blocked') notice = BLOCKED_NOTICE;
    return { form, result: runDesign(form), notice };
  });
  const [form, setForm] = useState<SlabForm>(initial.form);
  const [result, setResult] = useState<SlabResult>(initial.result);
  const [notice, setNotice] = useState(initial.notice);
  const designed = useRef<SlabForm>(initial.form);

  useEffect(() => {
    if (form === designed.current) return;
    const t = setTimeout(() => {
      designed.current = form;
      setResult(runDesign(form));
      if (!saveInputs(STORAGE_KEY, form)) setNotice(BLOCKED_NOTICE);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [form]);

  return { form, setForm, result, notice };
}
