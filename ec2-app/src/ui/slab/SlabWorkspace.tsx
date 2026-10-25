import type { ReactNode } from 'react';
import type { SlabResult } from '../../engine/slab/types';
import { Workspace } from '../Workspace';
import { DEFAULT_FORM, normaliseForm, type SlabForm } from './form';
import { SlabInputs } from './SlabInputs';

/** Slab inputs, with the live model (passed as children) beside them. */
export function SlabWorkspace({ form, result, onChange, storageNotice = '', children }: {
  form: SlabForm;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  result: SlabResult;
  onChange: (f: SlabForm) => void;
  children: ReactNode;
}) {
  return (
    <Workspace member="slab" form={form} onChange={onChange} reset={() => ({ ...DEFAULT_FORM, kind: form.kind })} normalise={normaliseForm} storageNotice={storageNotice} preview={children}>
      <SlabInputs form={form} result={result} onChange={onChange} />
    </Workspace>
  );
}
