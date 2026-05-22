import React from 'react';
import type { SteelSection } from '@/data/steelSections';

interface Props {
  section: SteelSection;
  width?:  number;
  height?: number;
}

/**
 * Engineering-standard cross-section drawing.
 *
 * Follows ISO 128 / BS 308 conventions:
 *  • 45° diagonal hatching on cut material
 *  • Thin solid extension (witness) lines — NOT dashed
 *  • Closed arrowheads on dimension lines
 *  • Centroidal axes as chain-dash lines
 *  • Section profile in 2× line weight vs dimension geometry
 */
export default function CrossSectionDrawing({
  section, width = 360, height = 280,
}: Props) {
  const cx = width / 2;
  const cy = height / 2;

  const maxDim = Math.max(section.h, section.b);
  const drawSize = Math.min(width - 140, height - 90);
  const scale = drawSize / maxDim;

  // Theme-aware colours
  const C = {
    fill:    'var(--color-accent-bg)',
    stroke:  'var(--color-accent)',
    axis:    'var(--color-text-muted)',
    text:    'var(--color-text)',
    muted:   'var(--color-text-muted)',
    grid:    'var(--color-border-sub)',
    hatch:   'var(--color-accent)',
  };

  // Unique pattern IDs per section to avoid SVG id collision
  const pid = `hatch-${section.id ?? section.type}`;
  const bgpid = `bghatch-${section.id ?? section.type}`;

  // ── Shared defs ──────────────────────────────────────────
  const Defs = () => (
    <defs>
      {/* Background grid */}
      <pattern id={bgpid} width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M 10 0 L 0 0 0 10" fill="none" stroke={C.grid} strokeWidth="0.35"/>
      </pattern>
      {/* 45° engineering hatch for cut material */}
      <pattern id={pid} x="0" y="0" width="6" height="6"
        patternUnits="userSpaceOnUse" patternTransform="rotate(45 0 0)">
        <line x1="0" y1="0" x2="0" y2="6"
          stroke={C.hatch} strokeWidth="0.55" opacity="0.45"/>
      </pattern>
    </defs>
  );

  // ── Background grid ───────────────────────────────────────
  const Grid = () => (
    <rect width={width} height={height} fill={`url(#${bgpid})`} opacity="0.5"/>
  );

  // ── Centroidal axes ───────────────────────────────────────
  const Axes = () => (
    <>
      {/* y-axis (horizontal) */}
      <line x1={20} y1={cy} x2={width - 20} y2={cy}
        stroke={C.axis} strokeDasharray="8 3 2 3" strokeWidth="0.7"/>
      {/* z-axis (vertical) */}
      <line x1={cx} y1={20} x2={cx} y2={height - 20}
        stroke={C.axis} strokeDasharray="8 3 2 3" strokeWidth="0.7"/>
      <text x={width - 14} y={cy + 11} fontSize="10" fontWeight="700"
        fontFamily="Inter,sans-serif" style={{ fill: C.text }}>y</text>
      <text x={cx + 5} y={24} fontSize="10" fontWeight="700"
        fontFamily="Inter,sans-serif" style={{ fill: C.text }}>z</text>
    </>
  );

  // ── Dimension line component ──────────────────────────────
  // Engineering style: solid thin line, closed arrowheads at both ends,
  // text centred above/beside the line.
  const Dim = ({
    x1, y1, x2, y2, label, vertical = false, offset = 20,
  }: {
    x1: number; y1: number; x2: number; y2: number;
    label: string; vertical?: boolean; offset?: number;
  }) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const arrSize = 5;
    return (
      <g style={{ stroke: C.muted, fill: C.muted }} strokeWidth="0.6">
        <line x1={x1} y1={y1} x2={x2} y2={y2}/>
        {!vertical ? (
          <>
            {/* left closed arrowhead */}
            <polygon points={`${x1},${y1} ${x1+arrSize},${y1-2} ${x1+arrSize},${y1+2}`}
              fill={C.muted} stroke="none"/>
            {/* right closed arrowhead */}
            <polygon points={`${x2},${y2} ${x2-arrSize},${y2-2} ${x2-arrSize},${y2+2}`}
              fill={C.muted} stroke="none"/>
            <text x={mx} y={my - 5} textAnchor="middle"
              fontSize="9.5" fontWeight="700" fontFamily="Inter,sans-serif"
              style={{ fill: C.text, stroke: 'none' }}>
              {label}
            </text>
          </>
        ) : (
          <>
            {/* top closed arrowhead */}
            <polygon points={`${x1},${y1} ${x1-2},${y1+arrSize} ${x1+2},${y1+arrSize}`}
              fill={C.muted} stroke="none"/>
            {/* bottom closed arrowhead */}
            <polygon points={`${x2},${y2} ${x2-2},${y2-arrSize} ${x2+2},${y2-arrSize}`}
              fill={C.muted} stroke="none"/>
            <text x={mx + offset} y={my + 3.5} textAnchor="middle"
              fontSize="9.5" fontWeight="700" fontFamily="Inter,sans-serif"
              style={{ fill: C.text, stroke: 'none' }}>
              {label}
            </text>
          </>
        )}
      </g>
    );
  };

  // ── Extension (witness) line — solid thin, per ISO 128 ────
  const Ext = ({ x1, y1, x2, y2 }: { x1:number; y1:number; x2:number; y2:number }) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2}
      stroke={C.muted} strokeWidth="0.5"/>
  );

  // ── Leader callout ────────────────────────────────────────
  const Leader = ({ x1, y1, x2, y2, label, anchor = 'start' }: {
    x1:number; y1:number; x2:number; y2:number; label:string;
    anchor?: 'start' | 'middle' | 'end';
  }) => (
    <>
      <circle cx={x1} cy={y1} r={1.5} fill={C.muted}/>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.muted} strokeWidth="0.6"/>
      <text x={x2 + (anchor === 'start' ? 3 : -3)} y={y2 + 3.5}
        textAnchor={anchor} fontSize="9.5" fontWeight="700"
        fontFamily="Inter,sans-serif"
        style={{ fill: C.text }}>
        {label}
      </text>
    </>
  );

  // ── Section shapes ────────────────────────────────────────
  const renderShape = () => {
    const sH  = section.h  * scale;
    const sB  = section.b  * scale;
    const sTw = Math.max(section.tw * scale, 1.4);
    const sTf = Math.max(section.tf * scale, 1.4);

    switch (section.type) {

      // ── UB / UC / UBP (I-section) ─────────────────────────
      case 'UB': case 'UC': case 'UBP': {
        const ix = cx - sB / 2;
        const iy = cy - sH / 2;
        // Fillet approximation: cut inside corners with a small chamfer
        const sR  = Math.min((section.r ?? 0) * scale, Math.min(sTf, (sB - sTw) / 2) * 0.8);
        const hw  = (sB - sTw) / 2;   // half the horizontal flange overhang

        // I-section path with fillet chamfers at web-to-flange junctions
        const path = [
          // top flange
          `M ${ix} ${iy}`,
          `h ${sB}`,
          `v ${sTf}`,
          // top-right fillet
          `h ${-(hw - sR)}`,
          `q 0 ${sR} ${-sR} ${sR}`,
          // web right side going down
          `v ${sH - 2 * sTf - 2 * sR}`,
          // bottom-right fillet
          `q 0 ${sR} ${sR} ${sR}`,
          // bottom flange going right
          `h ${hw - sR}`,
          `v ${sTf}`,
          `h ${-sB}`,
          `v ${-sTf}`,
          // bottom-left fillet
          `h ${hw - sR}`,
          `q 0 ${-sR} ${sR} ${-sR}`,
          // web left side going up
          `v ${-(sH - 2 * sTf - 2 * sR)}`,
          // top-left fillet
          `q 0 ${-sR} ${-sR} ${-sR}`,
          `h ${-(hw - sR)}`,
          `Z`,
        ].join(' ');

        const dimGap = 8;   // gap between section edge and extension line start
        const extLen = 26;  // extension line length

        return (
          <>
            {/* Section fill + hatch */}
            <path d={path} fill={C.fill} stroke="none"/>
            <path d={path} fill={`url(#${pid})`} stroke="none"/>
            {/* Outline — 2× heavier than dim lines */}
            <path d={path} fill="none" stroke={C.stroke} strokeWidth="1.8"
              strokeLinejoin="round"/>

            {/* ── h (total depth) ── left side */}
            <Ext x1={ix - dimGap} y1={iy}      x2={ix - extLen} y2={iy}/>
            <Ext x1={ix - dimGap} y1={iy + sH} x2={ix - extLen} y2={iy + sH}/>
            <Dim x1={ix - extLen + 4} y1={iy} x2={ix - extLen + 4} y2={iy + sH}
                 label={`h=${section.h}`} vertical offset={-22}/>

            {/* ── b (flange width) ── bottom */}
            <Ext x1={ix}      y1={iy + sH + dimGap} x2={ix}      y2={iy + sH + extLen}/>
            <Ext x1={ix + sB} y1={iy + sH + dimGap} x2={ix + sB} y2={iy + sH + extLen}/>
            <Dim x1={ix} y1={iy + sH + extLen - 4} x2={ix + sB} y2={iy + sH + extLen - 4}
                 label={`b=${section.b}`}/>

            {/* ── tf leader ── */}
            <Leader
              x1={cx + sB * 0.2} y1={iy + sTf / 2}
              x2={cx + sB / 2 + 28} y2={iy - 10}
              label={`tf=${section.tf}`}/>

            {/* ── tw leader ── */}
            <Leader
              x1={cx + sTw / 2 + 1} y1={cy + 10}
              x2={cx + sB / 2 + 28} y2={cy + 24}
              label={`tw=${section.tw}`}/>

            {/* ── r leader (fillet) ── */}
            {section.r > 0 && (
              <Leader
                x1={cx + sTw / 2 + sR * 0.7} y1={iy + sTf + sR * 0.7}
                x2={cx - sB / 2 - 30} y2={iy + sTf + sR + 12}
                label={`r=${section.r}`} anchor="end"/>
            )}
          </>
        );
      }

      // ── RHS / SHS ─────────────────────────────────────────
      case 'RHS': case 'SHS': {
        const t       = sTw;
        const ix      = cx - sB / 2;
        const iy      = cy - sH / 2;
        const outerR  = Math.min((section.r ?? 0) * scale, 8);
        const innerR  = Math.max(outerR - t * 0.7, 1);
        const dimGap  = 8;
        const extLen  = 26;
        return (
          <>
            {/* outer shell — hatched */}
            <rect x={ix} y={iy} width={sB} height={sH} rx={outerR}
              fill={C.fill} stroke="none"/>
            <rect x={ix} y={iy} width={sB} height={sH} rx={outerR}
              fill={`url(#${pid})`} stroke="none"/>
            {/* inner void — erase hatch in hollow */}
            <rect x={ix + t} y={iy + t} width={sB - 2*t} height={sH - 2*t}
              rx={innerR} fill="var(--color-surface-2)" stroke="none"/>
            {/* outlines */}
            <rect x={ix} y={iy} width={sB} height={sH} rx={outerR}
              fill="none" stroke={C.stroke} strokeWidth="1.8"/>
            <rect x={ix + t} y={iy + t} width={sB - 2*t} height={sH - 2*t}
              rx={innerR} fill="none" stroke={C.stroke} strokeWidth="1.2"/>

            {/* h — left side */}
            <Ext x1={ix - dimGap} y1={iy}      x2={ix - extLen} y2={iy}/>
            <Ext x1={ix - dimGap} y1={iy + sH} x2={ix - extLen} y2={iy + sH}/>
            <Dim x1={ix - extLen + 4} y1={iy} x2={ix - extLen + 4} y2={iy + sH}
                 label={`h=${section.h}`} vertical offset={-22}/>

            {/* b — bottom */}
            <Ext x1={ix}      y1={iy + sH + dimGap} x2={ix}      y2={iy + sH + extLen}/>
            <Ext x1={ix + sB} y1={iy + sH + dimGap} x2={ix + sB} y2={iy + sH + extLen}/>
            <Dim x1={ix} y1={iy + sH + extLen - 4} x2={ix + sB} y2={iy + sH + extLen - 4}
                 label={`b=${section.b}`}/>

            {/* t — wall thickness leader */}
            <Leader
              x1={ix + t / 2} y1={iy + sH * 0.3}
              x2={ix + sB / 2 + 28} y2={iy + sH * 0.3 - 16}
              label={`t=${section.tw}`}/>
          </>
        );
      }

      // ── CHS ───────────────────────────────────────────────
      case 'CHS': {
        const D  = section.h * scale;
        const R  = D / 2;
        const t  = sTw;
        return (
          <>
            {/* outer — hatched */}
            <circle cx={cx} cy={cy} r={R} fill={C.fill} stroke="none"/>
            <circle cx={cx} cy={cy} r={R} fill={`url(#${pid})`} stroke="none"/>
            {/* inner void */}
            <circle cx={cx} cy={cy} r={Math.max(R - t, 2)}
              fill="var(--color-surface-2)" stroke="none"/>
            {/* outlines */}
            <circle cx={cx} cy={cy} r={R}
              fill="none" stroke={C.stroke} strokeWidth="1.8"/>
            <circle cx={cx} cy={cy} r={Math.max(R - t, 2)}
              fill="none" stroke={C.stroke} strokeWidth="1.2"/>

            {/* D — horizontal outside diameter dimension */}
            <Ext x1={cx - R} y1={cy + R + 8} x2={cx - R} y2={cy + R + 28}/>
            <Ext x1={cx + R} y1={cy + R + 8} x2={cx + R} y2={cy + R + 28}/>
            <Dim x1={cx - R} y1={cy + R + 24} x2={cx + R} y2={cy + R + 24}
                 label={`D=${section.h}`}/>

            {/* t — wall thickness leader */}
            <Leader
              x1={cx + R - t / 2} y1={cy}
              x2={cx + R + 30} y2={cy - 20}
              label={`t=${section.tw}`}/>

            {/* inner diameter label */}
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize="9" fontWeight="600"
              fontFamily="Inter,sans-serif" style={{ fill: C.muted }}>
              d={(section.h - 2*section.tw).toFixed(1)}
            </text>
          </>
        );
      }

      // ── Angle (L) ─────────────────────────────────────────
      case 'L': {
        const ix = cx - sB / 2;
        const iy = cy - sH / 2;
        const t  = sTw;
        const path = `M ${ix} ${iy} h ${t} v ${sH - t} h ${sB - t} v ${t} h ${-sB} Z`;
        return (
          <>
            <path d={path} fill={C.fill} stroke="none"/>
            <path d={path} fill={`url(#${pid})`} stroke="none"/>
            <path d={path} fill="none" stroke={C.stroke} strokeWidth="1.8"
              strokeLinejoin="round"/>

            {/* h */}
            <Ext x1={ix - 8} y1={iy}      x2={ix - 26} y2={iy}/>
            <Ext x1={ix - 8} y1={iy + sH} x2={ix - 26} y2={iy + sH}/>
            <Dim x1={ix - 22} y1={iy} x2={ix - 22} y2={iy + sH}
                 label={`h=${section.h}`} vertical offset={-20}/>

            {/* b */}
            <Ext x1={ix}      y1={iy + sH + 8} x2={ix}      y2={iy + sH + 26}/>
            <Ext x1={ix + sB} y1={iy + sH + 8} x2={ix + sB} y2={iy + sH + 26}/>
            <Dim x1={ix} y1={iy + sH + 22} x2={ix + sB} y2={iy + sH + 22}
                 label={`b=${section.b}`}/>

            {/* t — thickness leader */}
            <Leader x1={ix + t / 2} y1={cy} x2={ix + 36} y2={cy + 20}
              label={`t=${section.tw}`}/>
          </>
        );
      }

      // ── Channel (C / PFC) ─────────────────────────────────
      case 'C': {
        const ix = cx - sB / 2;
        const iy = cy - sH / 2;
        const path = `M ${ix} ${iy}
          h ${sB} v ${sTf}
          h ${-(sB - sTw)} v ${sH - 2*sTf}
          h ${sB - sTw} v ${sTf}
          h ${-sB} Z`;
        return (
          <>
            <path d={path} fill={C.fill} stroke="none"/>
            <path d={path} fill={`url(#${pid})`} stroke="none"/>
            <path d={path} fill="none" stroke={C.stroke} strokeWidth="1.8"
              strokeLinejoin="round"/>

            {/* h */}
            <Ext x1={ix - 8} y1={iy}      x2={ix - 26} y2={iy}/>
            <Ext x1={ix - 8} y1={iy + sH} x2={ix - 26} y2={iy + sH}/>
            <Dim x1={ix - 22} y1={iy} x2={ix - 22} y2={iy + sH}
                 label={`h=${section.h}`} vertical offset={-20}/>

            {/* b */}
            <Ext x1={ix}      y1={iy + sH + 8} x2={ix}      y2={iy + sH + 26}/>
            <Ext x1={ix + sB} y1={iy + sH + 8} x2={ix + sB} y2={iy + sH + 26}/>
            <Dim x1={ix} y1={iy + sH + 22} x2={ix + sB} y2={iy + sH + 22}
                 label={`b=${section.b}`}/>

            {/* tf leader */}
            <Leader x1={cx} y1={iy + sTf / 2}
              x2={cx + sB / 2 + 28} y2={iy - 10}
              label={`tf=${section.tf}`}/>

            {/* tw leader */}
            <Leader x1={ix + sTw / 2} y1={cy}
              x2={ix - 38} y2={cy + 24}
              label={`tw=${section.tw}`} anchor="end"/>
          </>
        );
      }

      // ── Tee (T) ───────────────────────────────────────────
      case 'T': {
        const ix = cx - sB / 2;
        const iy = cy - sH / 2;
        const path = `M ${ix} ${iy}
          h ${sB} v ${sTf}
          h ${-(sB - sTw)/2} v ${sH - sTf}
          h ${-sTw} v ${-(sH - sTf)}
          h ${-(sB - sTw)/2} Z`;
        return (
          <>
            <path d={path} fill={C.fill} stroke="none"/>
            <path d={path} fill={`url(#${pid})`} stroke="none"/>
            <path d={path} fill="none" stroke={C.stroke} strokeWidth="1.8"
              strokeLinejoin="round"/>

            {/* h */}
            <Ext x1={ix - 8} y1={iy}      x2={ix - 26} y2={iy}/>
            <Ext x1={ix - 8} y1={iy + sH} x2={ix - 26} y2={iy + sH}/>
            <Dim x1={ix - 22} y1={iy} x2={ix - 22} y2={iy + sH}
                 label={`h=${section.h}`} vertical offset={-20}/>

            {/* b — top */}
            <Ext x1={ix}      y1={iy - 8} x2={ix}      y2={iy - 26}/>
            <Ext x1={ix + sB} y1={iy - 8} x2={ix + sB} y2={iy - 26}/>
            <Dim x1={ix} y1={iy - 22} x2={ix + sB} y2={iy - 22}
                 label={`b=${section.b}`}/>

            {/* tw/tf leaders */}
            <Leader x1={cx + sTw / 2 + 1} y1={iy + sTf + sH * 0.3}
              x2={cx + sB / 2 + 28} y2={iy + sTf + sH * 0.3}
              label={`tw=${section.tw}`}/>
            <Leader x1={cx + sB * 0.25} y1={iy + sTf / 2}
              x2={cx + sB / 2 + 28} y2={iy - 10}
              label={`tf=${section.tf}`}/>
          </>
        );
      }

      default: return null;
    }
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full block"
      style={{ maxHeight: '320px' }}>
      <Defs/>
      <Grid/>
      <Axes/>
      {renderShape()}
    </svg>
  );
}
