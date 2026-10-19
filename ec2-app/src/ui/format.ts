import { fmt } from '../engine/report/format';
import type { Quantity, Status } from '../engine/report/types';

export const valueText = (q: Quantity) => `${fmt(q.value, q.digits)}${q.unit ? ` ${q.unit}` : ''}`;

export const percent = (u: number) => `${(u * 100).toFixed(1)} %`;

export const STATUS_MARK: Record<Status, { mark: string; label: string }> = {
  pass: { mark: '✓', label: 'Pass' },
  fail: { mark: '✗', label: 'Fail' },
  warn: { mark: '!', label: 'Warning' },
  info: { mark: 'i', label: 'Information' },
};
