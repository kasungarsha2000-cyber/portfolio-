import type { Check, Quantity, Ref, Step } from './types';

export function step(partial: Omit<Step, 'refs'> & { refs?: Ref[] }): Step {
  return { ...partial, refs: partial.refs ?? [] };
}

export function makeCheck(id: string, title: string, demand: Quantity, capacity: Quantity, refs: Ref[]): Check {
  const utilisation = capacity.value === 0 ? Infinity : demand.value / capacity.value;
  return { id, title, demand, capacity, utilisation, status: utilisation <= 1 + 1e-9 ? 'pass' : 'fail', refs };
}
