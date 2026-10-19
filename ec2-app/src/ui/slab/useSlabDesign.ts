import { useEffect, useRef, useState } from 'react';
import type { SlabResult } from '../../engine/slab/types';
import { loadInputs, saveInputs } from '../../state/persist';
import { DEFAULT_FORM, normaliseForm, runDesign, type SlabForm } from './form';

export const STORAGE_KEY = 'ec2-design-studio:slab';
const DEBOUNCE_MS = 150;

/** Form state plus the engine result, recalculated 150 ms after the last change and saved in this browser. */
export function useSlabDesign(): { form: SlabForm; setForm: (f: SlabForm) => void; result: SlabResult } {
  const [initial] = useState(() => {
    const form = normaliseForm(loadInputs<unknown>(STORAGE_KEY, null)) ?? DEFAULT_FORM;
    return { form, result: runDesign(form) };
  });
  const [form, setForm] = useState<SlabForm>(initial.form);
  const [result, setResult] = useState<SlabResult>(initial.result);
  const designed = useRef<SlabForm>(initial.form);

  useEffect(() => {
    if (form === designed.current) return;
    const t = setTimeout(() => {
      designed.current = form;
      setResult(runDesign(form));
      saveInputs(STORAGE_KEY, form);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [form]);

  return { form, setForm, result };
}
