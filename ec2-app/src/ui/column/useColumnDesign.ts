import { useEffect, useRef, useState } from 'react';
import type { ColumnResult } from '../../engine/column/types';
import { readSaved, saveInputs } from '../../state/persist';
import { BLOCKED_NOTICE, UNREADABLE_NOTICE } from '../slab/useSlabDesign';
import { DEFAULT_COLUMN_FORM, normaliseColumnForm, runColumnDesign, type ColumnForm } from './form';

export const COLUMN_STORAGE_KEY = 'ec2-design-studio:column';
const DEBOUNCE_MS = 150;

/** Column form state plus the engine result, recalculated 150 ms after the last change and saved in this browser. */
export function useColumnDesign(): { form: ColumnForm; setForm: (f: ColumnForm) => void; result: ColumnResult; notice: string } {
  const [initial] = useState(() => {
    const saved = readSaved(COLUMN_STORAGE_KEY);
    let form = DEFAULT_COLUMN_FORM;
    let notice = '';
    if (saved.status === 'ok') {
      const f = normaliseColumnForm(saved.data);
      if (f) form = f;
      else notice = UNREADABLE_NOTICE;
    } else if (saved.status === 'corrupt') notice = UNREADABLE_NOTICE;
    else if (saved.status === 'blocked') notice = BLOCKED_NOTICE;
    return { form, result: runColumnDesign(form), notice };
  });
  const [form, setForm] = useState<ColumnForm>(initial.form);
  const [result, setResult] = useState<ColumnResult>(initial.result);
  const [notice, setNotice] = useState(initial.notice);
  const designed = useRef<ColumnForm>(initial.form);

  useEffect(() => {
    if (form === designed.current) return;
    const t = setTimeout(() => {
      designed.current = form;
      setResult(runColumnDesign(form));
      if (!saveInputs(COLUMN_STORAGE_KEY, form)) setNotice(BLOCKED_NOTICE);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [form]);

  return { form, setForm, result, notice };
}
