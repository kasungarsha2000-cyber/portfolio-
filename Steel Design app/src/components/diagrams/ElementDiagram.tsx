import React from 'react';

export type SupportType = 'fixed' | 'pinned' | 'roller' | 'free';
export type MemberOrientation = 'horizontal' | 'vertical';
export type LoadType =
  | { kind: 'axial-tension';    value: number }
  | { kind: 'axial-compression';value: number }
  | { kind: 'point';            value: number; position?: number /* 0..1 */ }
  | { kind: 'udl';              value: number /* kN/m */ }
  | { kind: 'moment';           value: number };

interface Props {
  length: number;                // mm
  orientation: MemberOrientation;
  leftSupport:  SupportType;
  rightSupport: SupportType;
  loads: LoadType[];
  /** Member name e.g. "457×191×82 UB" */
  label?: string;
}

/**
 * Element Diagram — renders a 2-D elevation of the structural element with:
 *   • Member as a thick line (horizontal beam, vertical column)
 *   • Support symbols at each end (pin, roller, fixed, free)
 *   • Load symbols (axial arrows, point loads, UDLs, moments)
 *   • Span / length annotation
 *
 * Inspired by SkyCiv's free beam calculator visualisation.
 */
export default function ElementDiagram({
  length,
  orientation,
  leftSupport,
  rightSupport,
  loads,
  label,
}: Props) {
  const W = 620, H = 260;
  const pad = 70;

  const isH = orientation === 'horizontal';

  // Member endpoints
  const x1 = pad,         y1 = H / 2;
  const x2 = W - pad,     y2 = H / 2;
  const memberLen = x2 - x1;

  const memberFill = 'var(--color-accent)';
  const text = 'var(--color-text)';
  const muted = 'var(--color-text-muted)';

  // ── Support drawing helpers ──
  const PinSupport = ({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) => {
    const s = 18; // size
    const dir = flip ? -1 : 1;
    return (
      <g>
        <polygon
          points={`${x},${y} ${x - s},${y + dir * s} ${x + s},${y + dir * s}`}
          fill="var(--color-surface-3)" stroke={text} strokeWidth="1.4"/>
        {/* hatched ground line */}
        <line x1={x - s - 6} y1={y + dir * s} x2={x + s + 6} y2={y + dir * s}
          stroke={text} strokeWidth="1.4"/>
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={i}
            x1={x - s + i * 5}     y1={y + dir * s}
            x2={x - s + i * 5 - 4} y2={y + dir * (s + 5)}
            stroke={text} strokeWidth="1"/>
        ))}
      </g>
    );
  };

  const RollerSupport = ({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) => {
    const s = 14;
    const dir = flip ? -1 : 1;
    return (
      <g>
        <polygon
          points={`${x},${y} ${x - s},${y + dir * s} ${x + s},${y + dir * s}`}
          fill="var(--color-surface-3)" stroke={text} strokeWidth="1.4"/>
        <circle cx={x - 7} cy={y + dir * (s + 4)} r={3.5} fill="none" stroke={text} strokeWidth="1.2"/>
        <circle cx={x + 7} cy={y + dir * (s + 4)} r={3.5} fill="none" stroke={text} strokeWidth="1.2"/>
        <line x1={x - s - 6} y1={y + dir * (s + 8)} x2={x + s + 6} y2={y + dir * (s + 8)}
          stroke={text} strokeWidth="1.4"/>
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={i}
            x1={x - s + i * 5}     y1={y + dir * (s + 8)}
            x2={x - s + i * 5 - 4} y2={y + dir * (s + 13)}
            stroke={text} strokeWidth="1"/>
        ))}
      </g>
    );
  };

  const FixedSupport = ({ x, y, side }: { x: number; y: number; side: 'left' | 'right' }) => {
    const s = 22;
    const dx = side === 'left' ? -1 : 1;
    return (
      <g>
        {/* vertical bar at the wall */}
        <line x1={x + dx * 0} y1={y - s} x2={x + dx * 0} y2={y + s}
          stroke={text} strokeWidth="1.8"/>
        {/* hatching */}
        {Array.from({ length: 9 }).map((_, i) => {
          const yy = y - s + i * (s * 2 / 8);
          return (
            <line key={i}
              x1={x}             y1={yy}
              x2={x + dx * 12}   y2={yy + 8}
              stroke={text} strokeWidth="1"/>
          );
        })}
      </g>
    );
  };

  const FreeSupport = ({ x, y }: { x: number; y: number }) => (
    <g>
      {/* small circle indicating free end */}
      <circle cx={x} cy={y} r={5} fill="var(--color-surface-2)" stroke={muted} strokeWidth="1"/>
    </g>
  );

  const Support = ({ type, x, y, side }: { type: SupportType; x: number; y: number; side: 'left' | 'right' }) => {
    switch (type) {
      case 'pinned': return <PinSupport x={x} y={y}/>;
      case 'roller': return <RollerSupport x={x} y={y}/>;
      case 'fixed':  return <FixedSupport x={x} y={y} side={side}/>;
      default:       return <FreeSupport x={x} y={y}/>;
    }
  };

  // ── Member ──
  const memberThickness = 14;
  const renderMember = () => (
    <g>
      <rect
        x={x1} y={y1 - memberThickness / 2}
        width={memberLen} height={memberThickness}
        fill={memberFill} stroke="var(--color-accent-h)" strokeWidth="1.2"
        rx={2}
      />
      {/* member highlight */}
      <line x1={x1} y1={y1 - memberThickness / 2 + 2}
        x2={x2} y2={y1 - memberThickness / 2 + 2}
        stroke="rgba(255,255,255,0.25)" strokeWidth="1.5"/>
    </g>
  );

  // ── Load symbols ──
  const renderLoads = () => loads.map((load, i) => {
    switch (load.kind) {
      case 'axial-tension': {
        // Tension: member pulled from both ends → arrows point OUTWARD (away from member)
        return (
          <g key={i}>
            <defs>
              <marker id={`tarrow-${i}`} markerWidth="12" markerHeight="12" refX="11" refY="4"
                orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L0,8 L11,4 Z" fill="#ef4444"/>
              </marker>
            </defs>
            {/* left arrow: starts at member end, points LEFT (outward) */}
            <line x1={x1 - 8} y1={y1} x2={x1 - 50} y2={y1}
              stroke="#ef4444" strokeWidth="2.2" markerEnd={`url(#tarrow-${i})`}/>
            {/* right arrow: starts at member end, points RIGHT (outward) */}
            <line x1={x2 + 8} y1={y1} x2={x2 + 50} y2={y1}
              stroke="#ef4444" strokeWidth="2.2" markerEnd={`url(#tarrow-${i})`}/>
            <text x={x1 - 32} y={y1 - 14} textAnchor="middle"
              fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#ef4444' }}>N = {load.value.toFixed(1)} kN</text>
            <text x={x2 + 32} y={y1 - 14} textAnchor="middle"
              fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#ef4444' }}>N = {load.value.toFixed(1)} kN</text>
          </g>
        );
      }
      case 'axial-compression': {
        // Compression: member pushed from both ends → arrows point INWARD (toward member)
        return (
          <g key={i}>
            <defs>
              <marker id={`carrow-${i}`} markerWidth="12" markerHeight="12" refX="11" refY="4"
                orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L0,8 L11,4 Z" fill="#3b82f6"/>
              </marker>
            </defs>
            {/* left arrow: from far left pointing RIGHT (inward toward member) */}
            <line x1={x1 - 50} y1={y1} x2={x1 - 8} y2={y1}
              stroke="#3b82f6" strokeWidth="2.2" markerEnd={`url(#carrow-${i})`}/>
            {/* right arrow: from far right pointing LEFT (inward toward member) */}
            <line x1={x2 + 50} y1={y1} x2={x2 + 8} y2={y1}
              stroke="#3b82f6" strokeWidth="2.2" markerEnd={`url(#carrow-${i})`}/>
            <text x={x1 - 32} y={y1 - 14} textAnchor="middle"
              fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#3b82f6' }}>N = {load.value.toFixed(1)} kN</text>
            <text x={x2 + 32} y={y1 - 14} textAnchor="middle"
              fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#3b82f6' }}>N = {load.value.toFixed(1)} kN</text>
          </g>
        );
      }
      case 'point': {
        const pos = load.position ?? 0.5;
        const px = x1 + memberLen * pos;
        return (
          <g key={i}>
            <defs>
              <marker id={`parrow-${i}`} markerWidth="10" markerHeight="10" refX="9" refY="5"
                orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L0,10 L9,5 Z" fill="#22c55e"/>
              </marker>
            </defs>
            <line x1={px} y1={y1 - 60} x2={px} y2={y1 - memberThickness/2 - 4}
              stroke="#22c55e" strokeWidth="2.4" markerEnd={`url(#parrow-${i})`}/>
            <text x={px + 4} y={y1 - 64} fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#22c55e' }}>{load.value.toFixed(1)} kN</text>
          </g>
        );
      }
      case 'udl': {
        const yTop = y1 - 50;
        const numArrows = 11;
        return (
          <g key={i}>
            <defs>
              <marker id={`udl-${i}`} markerWidth="8" markerHeight="8" refX="7" refY="4"
                orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L0,8 L7,4 Z" fill="#22c55e"/>
              </marker>
            </defs>
            {/* top bar */}
            <line x1={x1} y1={yTop} x2={x2} y2={yTop} stroke="#22c55e" strokeWidth="2"/>
            {/* arrows */}
            {Array.from({ length: numArrows }).map((_, k) => {
              const xx = x1 + (memberLen * k) / (numArrows - 1);
              return (
                <line key={k} x1={xx} y1={yTop + 2}
                  x2={xx} y2={y1 - memberThickness/2 - 3}
                  stroke="#22c55e" strokeWidth="1.6" markerEnd={`url(#udl-${i})`}/>
              );
            })}
            <text x={(x1 + x2) / 2} y={yTop - 6} textAnchor="middle"
              fontSize="11" fontWeight="800" fontFamily="Inter"
              style={{ fill: '#22c55e' }}>w = {load.value.toFixed(2)} kN/m</text>
          </g>
        );
      }
      case 'moment': {
        return (
          <g key={i}>
            <path d={`M ${x1 - 18} ${y1 + 16} A 22 22 0 1 1 ${x1 - 18} ${y1 - 16}`}
              fill="none" stroke="#a855f7" strokeWidth="2.2"/>
            <text x={x1 - 38} y={y1 - 22} fontSize="11" fontWeight="800"
              style={{ fill: '#a855f7' }}>M={load.value.toFixed(1)}</text>
          </g>
        );
      }
    }
  });

  return (
    <div className="rounded-xl overflow-hidden"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        border: '1px solid var(--color-border)',
      }}>
      {/* Header */}
      <div className="px-4 py-3 border-b flex justify-between items-center"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
        <span className="text-[10px] font-black uppercase tracking-widest"
          style={{ color: muted }}>Element Diagram</span>
        {label && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded"
            style={{
              backgroundColor: 'var(--color-accent-bg)',
              color: 'var(--color-accent)',
              border: '1px solid var(--color-accent)',
            }}>{label}</span>
        )}
      </div>

      <div className="p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" style={{ maxHeight: 280 }}>
          <defs>
            <pattern id="eldiag-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none"
                stroke="var(--color-border-sub)" strokeWidth="0.4"/>
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#eldiag-grid)" opacity="0.5"/>

          {renderMember()}
          {renderLoads()}

          {/* Supports */}
          <Support type={leftSupport}  x={x1} y={y1} side="left"/>
          <Support type={rightSupport} x={x2} y={y1} side="right"/>

          {/* Length dim line */}
          <g style={{ stroke: muted, fill: muted }} strokeWidth="0.7">
            <line x1={x1} y1={y1 + 70} x2={x2} y2={y1 + 70}/>
            <line x1={x1} y1={y1 + 64} x2={x1} y2={y1 + 76}/>
            <line x1={x2} y1={y1 + 64} x2={x2} y2={y1 + 76}/>
            <polygon points={`${x1},${y1+70} ${x1+5},${y1+67} ${x1+5},${y1+73}`} fill={muted} stroke="none"/>
            <polygon points={`${x2},${y1+70} ${x2-5},${y1+67} ${x2-5},${y1+73}`} fill={muted} stroke="none"/>
            <text x={(x1+x2)/2} y={y1 + 68 - 4} textAnchor="middle"
              fontSize="11" fontWeight="700" fontFamily="Inter"
              style={{ fill: text, stroke: 'none' }}>
              L = {length} mm
            </text>
          </g>

          {/* support labels */}
          <text x={x1} y={y1 + 50} textAnchor="middle" fontSize="9" fontWeight="700"
            style={{ fill: muted }}>{leftSupport.toUpperCase()}</text>
          <text x={x2} y={y1 + 50} textAnchor="middle" fontSize="9" fontWeight="700"
            style={{ fill: muted }}>{rightSupport.toUpperCase()}</text>
        </svg>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-t flex flex-wrap gap-4 text-[10px]"
        style={{ borderColor: 'var(--color-border)', color: muted }}>
        <span className="flex items-center gap-1">
          <span style={{ display: 'inline-block', width: 12, height: 3, backgroundColor: 'var(--color-accent)' }}/>
          Member
        </span>
        {loads.some(l => l.kind === 'axial-tension') && (
          <span className="flex items-center gap-1">
            <span style={{ display: 'inline-block', width: 12, height: 3, backgroundColor: '#ef4444' }}/>
            Tension
          </span>
        )}
        {loads.some(l => l.kind === 'axial-compression') && (
          <span className="flex items-center gap-1">
            <span style={{ display: 'inline-block', width: 12, height: 3, backgroundColor: '#3b82f6' }}/>
            Compression
          </span>
        )}
        {(loads.some(l => l.kind === 'point' || l.kind === 'udl')) && (
          <span className="flex items-center gap-1">
            <span style={{ display: 'inline-block', width: 12, height: 3, backgroundColor: '#22c55e' }}/>
            Transverse Load
          </span>
        )}
      </div>
    </div>
  );
}
