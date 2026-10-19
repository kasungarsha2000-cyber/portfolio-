import { Fragment } from 'react';
import { richParts } from '../render/richText';

/** Engineering shorthand in plain text ("A_s,req", "σ_s") shown with proper subscripts. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((p, k) =>
        p.sub ? <sub key={k}>{p.text}</sub> : p.italic ? <i key={k} className="ec2-sym">{p.text}</i> : <Fragment key={k}>{p.text}</Fragment>,
      )}
    </>
  );
}
