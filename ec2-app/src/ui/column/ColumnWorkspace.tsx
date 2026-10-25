import type { ReactNode } from 'react';
import type { ColumnResult } from '../../engine/column/types';
import { Workspace } from '../Workspace';
import { ColumnInputs } from './ColumnInputs';
import { DEFAULT_COLUMN_FORM, normaliseColumnForm, type ColumnForm } from './form';

/** Column inputs, with the live model (passed as children) beside them. */
export function ColumnWorkspace({ form, result, onChange, storageNotice = '', children }: {
  form: ColumnForm;
  result: ColumnResult;
  onChange: (f: ColumnForm) => void;
  /** a message about saved inputs (unreadable, or storage blocked) */
  storageNotice?: string;
  children: ReactNode;
}) {
  return (
    <Workspace member="column" form={form} onChange={onChange} reset={() => DEFAULT_COLUMN_FORM} normalise={normaliseColumnForm} storageNotice={storageNotice} preview={children}>
      <ColumnInputs form={form} result={result} onChange={onChange} />
    </Workspace>
  );
}
