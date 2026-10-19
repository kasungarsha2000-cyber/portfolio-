import { memo } from 'react';
import { texToSvg } from '../render/tex';

/** Typeset TeX (our own engine strings only — never user text). */
export const Equation = memo(function Equation({ tex, display = false }: { tex: string; display?: boolean }) {
  let svg = '';
  try {
    svg = texToSvg(tex, display);
  } catch {
    return <code className="ec2-eq-fallback">{tex}</code>;
  }
  return <span className={display ? 'ec2-eq ec2-eq--display' : 'ec2-eq'} data-tex={tex} dangerouslySetInnerHTML={{ __html: svg }} />;
});
