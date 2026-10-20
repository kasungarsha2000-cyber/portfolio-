import { useEffect, useRef, useState } from 'react';
import type { BeamResult } from '../../engine/beam/types';
import { readSaved, saveInputs } from '../../state/persist';
import { BLOCKED_NOTICE, UNREADABLE_NOTICE } from '../slab/useSlabDesign';
import { DEFAULT_BEAM_FORM, normaliseBeamForm, runBeamDesign, type BeamForm } from './form';

export const BEAM_STORAGE_KEY = 'ec2-design-studio:beam';
const DEBOUNCE_MS = 150;

/** Beam form state plus the engine result, recalculated 150 ms after the last change and saved in this browser. */
export function useBeamDesign(): { form: BeamForm; setForm: (f: BeamForm) => void; result: BeamResult; notice: string } {
  const [initial] = useState(() => {
    const saved = readSaved(BEAM_STORAGE_KEY);
    let form = DEFAULT_BEAM_FORM;
    let notice = '';
    if (saved.status === 'ok') {
      const f = normaliseBeamForm(saved.data);
      if (f) form = f;
      else notice = UNREADABLE_NOTICE;
    } else if (saved.status === 'corrupt') notice = UNREADABLE_NOTICE;
    else if (saved.status === 'blocked') notice = BLOCKED_NOTICE;
    return { form, result: runBeamDesign(form), notice };
  });
  const [form, setForm] = useState<BeamForm>(initial.form);
  const [result, setResult] = useState<BeamResult>(initial.result);
  const [notice, setNotice] = useState(initial.notice);
  const designed = useRef<BeamForm>(initial.form);

  useEffect(() => {
    if (form === designed.current) return;
    const t = setTimeout(() => {
      designed.current = form;
      setResult(runBeamDesign(form));
      if (!saveInputs(BEAM_STORAGE_KEY, form)) setNotice(BLOCKED_NOTICE);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [form]);

  return { form, setForm, result, notice };
}
