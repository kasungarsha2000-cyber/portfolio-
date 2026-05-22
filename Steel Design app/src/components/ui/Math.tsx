/**
 * Math.tsx — KaTeX wrapper that imports katex directly as an ES module.
 *
 * Importing katex directly (not via react-katex) ensures Vite bundles
 * the full KaTeX library — including all function-registration side effects —
 * so commands like \frac, \gamma, \cdot, \times always work.
 */
import React from 'react';
import katex from 'katex';
// Bundle KaTeX CSS so fonts are served from the same origin — no CDN dependency.
import 'katex/dist/katex.min.css';

interface MathProps {
  math: string;
  className?: string;
}

/** Inline math — renders inside a <span>, displayMode = false */
export function InlineMath({ math, className }: MathProps) {
  try {
    const html = katex.renderToString(math, {
      throwOnError: false,
      displayMode: false,
      output: 'html',
    });
    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return (
      <span className={className} style={{ color: '#ef4444', fontFamily: 'monospace' }}>
        {math}
      </span>
    );
  }
}

/** Block (display) math — renders inside a <div>, displayMode = true */
export function BlockMath({ math, className }: MathProps) {
  try {
    const html = katex.renderToString(math, {
      throwOnError: false,
      displayMode: true,
      output: 'html',
    });
    return (
      <div
        className={className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return (
      <div className={className} style={{ color: '#ef4444', fontFamily: 'monospace' }}>
        {math}
      </div>
    );
  }
}
