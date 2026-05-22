import React from 'react';
import type { SteelSection } from '@/data/steelSections';
import CrossSectionDrawing from './CrossSectionDrawing';
import ElementDiagram from './ElementDiagram';
import type { SupportType, MemberOrientation, LoadType } from './ElementDiagram';

export interface MemberVisualizerProps {
  section: SteelSection;
  connectionType: 'welded' | 'bolted';
  boltDiameter: number;
  numBoltRows: number;
  numBoltsPerRow: number;
  e1: number;
  e2: number;
  p1: number;
  designForce?: number;          // kN
  /** Member length in mm — used for element diagram */
  length?: number;
  orientation?: MemberOrientation;
  leftSupport?: SupportType;
  rightSupport?: SupportType;
  /** Load type override — defaults to axial tension */
  loadKind?: 'tension' | 'compression' | 'flexural';
  /** UDL value in kN/m (used when loadKind === 'flexural') */
  udl?: number;
}

/**
 * Top-level visualisation panel: stacks three diagrams
 *   1. Element Diagram   — member elevation with supports & loads
 *   2. Cross Section     — fully dimensioned profile of the section
 *   3. Connection Detail — plan view of bolt arrangement (or weld)
 */
export default function MemberVisualizer({
  section,
  connectionType,
  boltDiameter,
  numBoltRows,
  numBoltsPerRow,
  e1, e2, p1,
  designForce,
  length = 3000,
  orientation = 'horizontal',
  leftSupport = 'pinned',
  rightSupport = 'pinned',
  loadKind = 'tension',
  udl,
}: MemberVisualizerProps) {

  // Build loads array based on load kind
  const loads: LoadType[] = [];
  if (loadKind === 'tension' && designForce != null) {
    loads.push({ kind: 'axial-tension', value: designForce });
  } else if (loadKind === 'compression' && designForce != null) {
    loads.push({ kind: 'axial-compression', value: designForce });
  } else if (loadKind === 'flexural') {
    if (udl != null) loads.push({ kind: 'udl', value: udl });
    else if (designForce != null) loads.push({ kind: 'point', value: designForce, position: 0.5 });
  }

  // ── Bolted connection plan view ──
  const numRows = Math.max(numBoltRows, 1);
  const numPer  = Math.max(numBoltsPerRow, 1);
  const plateLength = 2 * e1 + (numRows - 1) * p1;
  const interBolt = numPer > 1 ? (section.b - 2 * e2) / (numPer - 1) : 0;
  const plateWidth = section.b;

  const connW = 540, connH = 220;
  const padX = 50, padY = 50;
  const plateScale = Math.min((connW - 2*padX) / plateLength, (connH - 2*padY) / plateWidth);
  const drawnL = plateLength * plateScale;
  const drawnW = plateWidth * plateScale;
  const plateX = (connW - drawnL) / 2;
  const plateY = (connH - drawnW) / 2;
  const d0 = boltDiameter + (boltDiameter <= 24 ? 2 : 3);
  const holeR = Math.max((d0 / 2) * plateScale, 3);
  const bolts: { cx: number; cy: number }[] = [];
  for (let r = 0; r < numRows; r++)
    for (let p = 0; p < numPer; p++)
      bolts.push({
        cx: plateX + (e1 + r * p1) * plateScale,
        cy: plateY + (e2 + p * interBolt) * plateScale,
      });

  // ════════════════════════════════════════════════════════
  return (
    <div className="space-y-4">

      {/* 1 ── Element Diagram ── */}
      <ElementDiagram
        length={length}
        orientation={orientation}
        leftSupport={leftSupport}
        rightSupport={rightSupport}
        loads={loads}
        label={section.name}
      />

      {/* 2 ── Cross-section ── */}
      <div className="rounded-xl overflow-hidden"
        style={{
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-border)',
        }}>
        <div className="px-4 py-3 border-b flex justify-between items-center"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
          <span className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: 'var(--color-text-muted)' }}>
            Cross-section ({section.type})
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded"
            style={{
              backgroundColor: 'var(--color-accent-bg)',
              color: 'var(--color-accent)',
              border: '1px solid var(--color-accent)',
            }}>{section.name}</span>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-[1fr_180px] gap-4 items-center">
          <CrossSectionDrawing section={section}/>

          {/* Section property panel */}
          <div className="text-[10px] grid grid-cols-2 gap-x-3 gap-y-1.5 self-start"
            style={{ color: 'var(--color-text-muted)' }}>
            <div>h <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.h}</span></div>
            <div>b <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.b}</span></div>
            <div>tw <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.tw}</span></div>
            <div>tf <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.tf}</span></div>
            <div>r <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.r}</span></div>
            <div>A <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.A}</span></div>
            <div className="col-span-2 border-t pt-1.5 mt-1" style={{ borderColor: 'var(--color-border-sub)' }}/>
            <div>Iy <span style={{ color: 'var(--color-text)' }} className="font-bold">{(section.Iy/1e6).toFixed(1)}×10⁶</span></div>
            <div>Iz <span style={{ color: 'var(--color-text)' }} className="font-bold">{(section.Iz/1e6).toFixed(2)}×10⁶</span></div>
            <div>Wel,y <span style={{ color: 'var(--color-text)' }} className="font-bold">{(section.Wel_y/1e3).toFixed(0)}×10³</span></div>
            <div>Wpl,y <span style={{ color: 'var(--color-text)' }} className="font-bold">{(section.Wpl_y/1e3).toFixed(0)}×10³</span></div>
            <div>iy <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.iy}</span></div>
            <div>iz <span style={{ color: 'var(--color-text)' }} className="font-bold">{section.iz}</span></div>
            <div className="col-span-2 text-[8px] uppercase tracking-widest opacity-60 mt-1">
              All dims in mm · I in mm⁴ · W in mm³
            </div>
          </div>
        </div>
      </div>

      {/* 3 ── Connection Detail (only relevant if bolted) ── */}
      {connectionType === 'bolted' && (
        <div className="rounded-xl overflow-hidden"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            border: '1px solid var(--color-border)',
          }}>
          <div className="px-4 py-3 border-b flex justify-between items-center"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
            <span className="text-[10px] font-black uppercase tracking-widest"
              style={{ color: 'var(--color-text-muted)' }}>
              Connection Detail — Plan
            </span>
            <span className="text-[10px] font-bold"
              style={{ color: 'var(--color-text-muted)' }}>
              {numRows * numPer} × M{boltDiameter} bolts · d₀ = {d0} mm
            </span>
          </div>
          <div className="p-3">
            <svg viewBox={`0 0 ${connW} ${connH}`} className="w-full block" style={{ maxHeight: 240 }}>
              <defs>
                <pattern id="conn-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none"
                    stroke="var(--color-border-sub)" strokeWidth="0.4"/>
                </pattern>
                <marker id="conn-arrow" markerWidth="10" markerHeight="10" refX="9" refY="4"
                  orient="auto" markerUnits="strokeWidth">
                  <path d="M0,0 L0,8 L9,4 Z" fill="#ef4444"/>
                </marker>
              </defs>
              <rect width={connW} height={connH} fill="url(#conn-grid)" opacity="0.5"/>

              {/* Plate */}
              <rect x={plateX} y={plateY} width={drawnL} height={drawnW}
                fill="var(--color-accent-bg)" stroke="var(--color-accent)" strokeWidth="1.6" rx={2}/>

              {/* Bolts */}
              {bolts.map((b, i) => (
                <g key={i}>
                  <circle cx={b.cx} cy={b.cy} r={holeR}
                    fill="var(--color-surface)" stroke="var(--color-text)" strokeWidth="1"/>
                  <line x1={b.cx-holeR} y1={b.cy} x2={b.cx+holeR} y2={b.cy}
                    stroke="var(--color-text)" strokeWidth="0.6" strokeDasharray="2 2"/>
                  <line x1={b.cx} y1={b.cy-holeR} x2={b.cx} y2={b.cy+holeR}
                    stroke="var(--color-text)" strokeWidth="0.6" strokeDasharray="2 2"/>
                </g>
              ))}

              {/* Force arrows — tension: plate pulled outward, arrows point AWAY from plate */}
              <line x1={plateX - 6}  y1={plateY + drawnW/2}
                x2={plateX - 38} y2={plateY + drawnW/2}
                stroke="#ef4444" strokeWidth="2" markerEnd="url(#conn-arrow)"/>
              <line x1={plateX + drawnL + 6}  y1={plateY + drawnW/2}
                x2={plateX + drawnL + 38} y2={plateY + drawnW/2}
                stroke="#ef4444" strokeWidth="2" markerEnd="url(#conn-arrow)"/>

              {/* Dimensions: e1, p1, e2 */}
              <g stroke="var(--color-text-muted)" fill="var(--color-text-muted)" strokeWidth="0.6">
                {/* e1 */}
                <line x1={plateX} y1={plateY - 20} x2={plateX + e1 * plateScale} y2={plateY - 20}/>
                <line x1={plateX} y1={plateY - 24} x2={plateX} y2={plateY - 6}/>
                <line x1={plateX + e1*plateScale} y1={plateY - 24} x2={plateX + e1*plateScale} y2={plateY - 6}/>
                <text x={plateX + e1*plateScale/2} y={plateY - 24} textAnchor="middle" fontSize="10"
                  fontWeight="700" style={{ fill: 'var(--color-text)', stroke: 'none' }}>
                  e₁={e1}
                </text>

                {/* p1 (if multi-row) */}
                {numRows > 1 && (
                  <>
                    <line
                      x1={plateX + e1*plateScale} y1={plateY - 36}
                      x2={plateX + (e1+p1)*plateScale} y2={plateY - 36}/>
                    <text x={plateX + (e1+p1/2)*plateScale} y={plateY - 40}
                      textAnchor="middle" fontSize="10" fontWeight="700"
                      style={{ fill: 'var(--color-text)', stroke: 'none' }}>
                      p₁={p1}
                    </text>
                  </>
                )}

                {/* e2 (vertical) */}
                <line x1={plateX + drawnL + 18} y1={plateY}
                      x2={plateX + drawnL + 18} y2={plateY + e2*plateScale}/>
                <line x1={plateX + drawnL + 14} y1={plateY}
                      x2={plateX + drawnL + 22} y2={plateY}/>
                <line x1={plateX + drawnL + 14} y1={plateY + e2*plateScale}
                      x2={plateX + drawnL + 22} y2={plateY + e2*plateScale}/>
                <text x={plateX + drawnL + 30} y={plateY + e2*plateScale/2 + 3}
                  fontSize="10" fontWeight="700"
                  style={{ fill: 'var(--color-text)', stroke: 'none' }}>
                  e₂={e2}
                </text>

                {/* Total length L */}
                <line x1={plateX} y1={plateY + drawnW + 22}
                  x2={plateX + drawnL} y2={plateY + drawnW + 22}/>
                <line x1={plateX} y1={plateY + drawnW + 18}
                  x2={plateX} y2={plateY + drawnW + 26}/>
                <line x1={plateX + drawnL} y1={plateY + drawnW + 18}
                  x2={plateX + drawnL} y2={plateY + drawnW + 26}/>
                <text x={plateX + drawnL/2} y={plateY + drawnW + 36} textAnchor="middle"
                  fontSize="10" fontWeight="700"
                  style={{ fill: 'var(--color-text)', stroke: 'none' }}>
                  L = {plateLength.toFixed(0)} mm
                </text>

                {/* d0 callout */}
                {bolts[0] && (
                  <>
                    <line x1={bolts[0].cx + holeR + 2} y1={bolts[0].cy - holeR - 2}
                      x2={bolts[0].cx + 26} y2={bolts[0].cy - 20}/>
                    <text x={bolts[0].cx + 30} y={bolts[0].cy - 22}
                      fontSize="9" fontWeight="700"
                      style={{ fill: 'var(--color-text)', stroke: 'none' }}>
                      d₀={d0}
                    </text>
                  </>
                )}
              </g>
            </svg>
          </div>
        </div>
      )}

    </div>
  );
}
