import type { ReactNode } from 'react';
import type { BeamResult } from '../../engine/beam/types';
import { Workspace } from '../Workspace';
import { BeamInputs } from './BeamInputs';
import { DEFAULT_BEAM_FORM, normaliseBeamForm, type BeamForm } from './form';

/** Beam inputs, with the live model (passed as children) beside them. */
export function BeamWorkspace({ form, result, onChange, storageNotice = '', children }: {
  form: BeamForm;
  result: BeamResult;
  onChange: (f: BeamForm) => void;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  children: ReactNode;
}) {
  return (
    <Workspace member="beam" form={form} onChange={onChange} reset={() => ({ ...DEFAULT_BEAM_FORM, kind: form.kind })} normalise={normaliseBeamForm} storageNotice={storageNotice} preview={children}>
      <BeamInputs form={form} result={result} onChange={onChange} />
    </Workspace>
  );
}
