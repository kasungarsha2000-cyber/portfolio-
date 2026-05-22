/**
 * reportPrinter.ts
 * Generates a print-ready A4 HTML engineering report for each design module.
 * Uses katex.renderToString() for equations and inline SVG for drawings.
 * Opens a new window and triggers window.print().
 */

import katex from 'katex';
import type { SteelSection } from '@/data/steelSections';
import type { TensionDesignInputs, TensionDesignResults } from './tensionEngine';
import type { CompressionDesignInputs, CompressionDesignResults } from './compressionEngine';
import type { FlexuralDesignInputs, FlexuralDesignResults } from './flexuralEngine';
import type { CombinedDesignInputs, CombinedDesignResults } from './combinedEngine';

// ─── KaTeX helper ──────────────────────────────────────────────────────────────
function mH(latex: string, display = false): string {
  try {
    return katex.renderToString(latex, { throwOnError: false, displayMode: display, output: 'html' });
  } catch {
    return `<code style="color:#c00">${latex}</code>`;
  }
}

// ─── Cross-section SVG (print-friendly hardcoded colours) ─────────────────────
function sectionSvgStr(s: SteelSection): string {
  const W = 260, H = 220;
  const FILL = '#ebebeb', STROKE = '#1a1a1a', HATCH = '#777', DIM = '#555';
  const pid = `h${Math.random().toString(36).slice(2, 7)}`;

  const hatDef = `<defs><pattern id="${pid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${HATCH}" stroke-width="0.55" opacity="0.45"/></pattern></defs>`;

  if (s.type === 'UB' || s.type === 'UC' || s.type === 'T') {
    const sx = Math.min((W - 70) / s.b, (H - 55) / s.h) * 0.82;
    const dW = s.b * sx, dH = s.h * sx, dTf = Math.max(s.tf * sx, 3), dTw = Math.max(s.tw * sx, 2);
    const ox = (W - dW) / 2, oy = (H - dH) / 2;
    const cx = ox + dW / 2, hw = dTw / 2;
    const path = `M${ox} ${oy}H${ox+dW}V${oy+dTf}H${cx+hw}V${oy+dH-dTf}H${ox+dW}V${oy+dH}H${ox}V${oy+dH-dTf}H${cx-hw}V${oy+dTf}H${ox}Z`;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:200px;display:block">
      ${hatDef}
      <path d="${path}" fill="${FILL}"/>
      <path d="${path}" fill="url(#${pid})"/>
      <path d="${path}" fill="none" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="${cx}" y1="${oy-8}" x2="${cx}" y2="${oy+dH+8}" stroke="${DIM}" stroke-width="0.6" stroke-dasharray="8 3 2 3"/>
      <line x1="${ox-8}" y1="${oy+dH/2}" x2="${ox+dW+8}" y2="${oy+dH/2}" stroke="${DIM}" stroke-width="0.6" stroke-dasharray="8 3 2 3"/>
      <line x1="${ox-16}" y1="${oy}" x2="${ox-16}" y2="${oy+dH}" stroke="${DIM}" stroke-width="0.5"/>
      <line x1="${ox-20}" y1="${oy}" x2="${ox-10}" y2="${oy}" stroke="${DIM}" stroke-width="0.5"/>
      <line x1="${ox-20}" y1="${oy+dH}" x2="${ox-10}" y2="${oy+dH}" stroke="${DIM}" stroke-width="0.5"/>
      <text x="${ox-28}" y="${oy+dH/2+3}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" fill="${DIM}" transform="rotate(-90,${ox-28},${oy+dH/2})">h=${s.h}</text>
      <line x1="${ox}" y1="${oy+dH+16}" x2="${ox+dW}" y2="${oy+dH+16}" stroke="${DIM}" stroke-width="0.5"/>
      <line x1="${ox}" y1="${oy+dH+12}" x2="${ox}" y2="${oy+dH+20}" stroke="${DIM}" stroke-width="0.5"/>
      <line x1="${ox+dW}" y1="${oy+dH+12}" x2="${ox+dW}" y2="${oy+dH+20}" stroke="${DIM}" stroke-width="0.5"/>
      <text x="${cx}" y="${oy+dH+29}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" fill="${DIM}">b=${s.b}</text>
      <text x="${ox+dW+4}" y="${oy+dTf/2+3}" font-size="7" font-family="Arial,sans-serif" fill="${DIM}">tf=${s.tf}</text>
      <text x="${cx+hw+2}" y="${oy+dH/2+3}" font-size="7" font-family="Arial,sans-serif" fill="${DIM}">tw=${s.tw}</text>
    </svg>`;
  }

  if (s.type === 'SHS' || s.type === 'RHS') {
    const sx = Math.min((W - 70) / s.b, (H - 55) / s.h) * 0.80;
    const dW = s.b * sx, dH = s.h * sx, t = Math.max(s.tf * sx, 3);
    const ox = (W - dW) / 2, oy = (H - dH) / 2;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:200px;display:block">
      ${hatDef}
      <rect x="${ox}" y="${oy}" width="${dW}" height="${dH}" fill="${FILL}"/>
      <rect x="${ox}" y="${oy}" width="${dW}" height="${dH}" fill="url(#${pid})"/>
      <rect x="${ox+t}" y="${oy+t}" width="${dW-2*t}" height="${dH-2*t}" fill="white"/>
      <rect x="${ox}" y="${oy}" width="${dW}" height="${dH}" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
      <rect x="${ox+t}" y="${oy+t}" width="${dW-2*t}" height="${dH-2*t}" fill="none" stroke="${STROKE}" stroke-width="1"/>
      <text x="${ox+dW/2}" y="${oy+dH+28}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" fill="${DIM}">b=${s.b} × h=${s.h} t=${s.tf}</text>
    </svg>`;
  }

  if (s.type === 'CHS') {
    const r = Math.min((W - 70) / 2, (H - 55) / 2) * 0.82;
    const cx2 = W / 2, cy2 = H / 2;
    const sx = r / (s.h / 2);
    const ri = Math.max(r - s.tf * sx, r * 0.5);
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:200px;display:block">
      ${hatDef}
      <circle cx="${cx2}" cy="${cy2}" r="${r}" fill="${FILL}"/>
      <circle cx="${cx2}" cy="${cy2}" r="${r}" fill="url(#${pid})"/>
      <circle cx="${cx2}" cy="${cy2}" r="${ri}" fill="white"/>
      <circle cx="${cx2}" cy="${cy2}" r="${r}" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
      <circle cx="${cx2}" cy="${cy2}" r="${ri}" fill="none" stroke="${STROKE}" stroke-width="1"/>
      <text x="${cx2}" y="${cy2+r+18}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" fill="${DIM}">D=${s.h} t=${s.tf}</text>
    </svg>`;
  }

  // Fallback
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-height:200px;display:block">
    <rect x="40" y="30" width="180" height="160" fill="${FILL}" stroke="${STROKE}" stroke-width="1.5"/>
    <text x="130" y="115" text-anchor="middle" font-size="13" font-family="Arial,sans-serif" font-weight="bold" fill="${STROKE}">${s.name}</text>
  </svg>`;
}

// ─── Element diagram SVG ───────────────────────────────────────────────────────
type SupportT = 'fixed' | 'pinned' | 'roller';
type LoadKindT = 'tension' | 'compression' | 'flexural';

function elementSvgStr(opts: {
  length: number;
  leftSupport: SupportT;
  rightSupport: SupportT;
  loadKind: LoadKindT;
  forceKN?: number;
  udl?: number;
  sectionName?: string;
  orientation?: 'horizontal' | 'vertical';
}): string {
  const { length, leftSupport, rightSupport, loadKind, forceKN, udl, sectionName } = opts;
  const W = 560, H = 150;
  const by = 75, bh = 11;
  const x1 = 95, x2 = 465;
  const BEAM = '#2a2a2a', DIM = '#555', FORCE = '#cc0000', COMP = '#0055cc';
  let s = '';

  // Beam
  s += `<rect x="${x1}" y="${by-bh/2}" width="${x2-x1}" height="${bh}" fill="#d8d8d8" stroke="${BEAM}" stroke-width="1.4"/>`;
  if (sectionName) s += `<text x="${(x1+x2)/2}" y="${by-10}" text-anchor="middle" font-size="9" font-family="Arial,sans-serif" font-weight="bold" fill="${BEAM}">${sectionName}</text>`;

  // Length dim
  s += `<line x1="${x1}" y1="${by+bh/2+16}" x2="${x2}" y2="${by+bh/2+16}" stroke="${DIM}" stroke-width="0.6"/>
        <line x1="${x1}" y1="${by+bh/2+12}" x2="${x1}" y2="${by+bh/2+20}" stroke="${DIM}" stroke-width="0.6"/>
        <line x1="${x2}" y1="${by+bh/2+12}" x2="${x2}" y2="${by+bh/2+20}" stroke="${DIM}" stroke-width="0.6"/>
        <text x="${(x1+x2)/2}" y="${by+bh/2+30}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" fill="${DIM}">L = ${(length/1000).toFixed(2)} m</text>`;

  // Supports
  const drawSup = (x: number, side: 'L'|'R', type: SupportT) => {
    const baseY = by + bh / 2;
    if (type === 'pinned') {
      s += `<polygon points="${x},${baseY} ${x-9},${baseY+14} ${x+9},${baseY+14}" fill="${DIM}"/>
            <line x1="${x-12}" y1="${baseY+16}" x2="${x+12}" y2="${baseY+16}" stroke="${BEAM}" stroke-width="1.2"/>`;
    } else if (type === 'fixed') {
      const wx = side === 'L' ? x - 10 : x;
      s += `<rect x="${wx}" y="${baseY-14}" width="10" height="28" fill="${DIM}"/>`;
      for (let i = 0; i < 5; i++) {
        const yy = baseY - 12 + i * 6;
        const dx = side === 'L' ? 6 : -6;
        s += `<line x1="${wx + (side==='L'?10:0)}" y1="${yy}" x2="${wx + (side==='L'?10:0) + dx}" y2="${yy+6}" stroke="${BEAM}" stroke-width="0.8"/>`;
      }
    } else {
      s += `<polygon points="${x},${baseY} ${x-9},${baseY+13} ${x+9},${baseY+13}" fill="${DIM}"/>
            <circle cx="${x-5}" cy="${baseY+16}" r="3" fill="none" stroke="${BEAM}" stroke-width="0.8"/>
            <circle cx="${x+5}" cy="${baseY+16}" r="3" fill="none" stroke="${BEAM}" stroke-width="0.8"/>`;
    }
  };
  drawSup(x1, 'L', leftSupport);
  drawSup(x2, 'R', rightSupport);

  const AL = 42;
  if (loadKind === 'tension' && forceKN != null) {
    s += `<defs><marker id="ta" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0L0,7L7,3.5Z" fill="${FORCE}"/></marker></defs>
          <line x1="${x1-5}" y1="${by}" x2="${x1-AL}" y2="${by}" stroke="${FORCE}" stroke-width="2" marker-end="url(#ta)"/>
          <line x1="${x2+5}" y1="${by}" x2="${x2+AL}" y2="${by}" stroke="${FORCE}" stroke-width="2" marker-end="url(#ta)"/>
          <text x="${x1-AL/2-5}" y="${by-8}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" font-weight="bold" fill="${FORCE}">N=${forceKN.toFixed(1)} kN</text>
          <text x="${x2+AL/2+5}" y="${by-8}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" font-weight="bold" fill="${FORCE}">N=${forceKN.toFixed(1)} kN</text>`;
  } else if (loadKind === 'compression' && forceKN != null) {
    s += `<defs><marker id="ca" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0L0,7L7,3.5Z" fill="${COMP}"/></marker></defs>
          <line x1="${x1-AL}" y1="${by}" x2="${x1-5}" y2="${by}" stroke="${COMP}" stroke-width="2" marker-end="url(#ca)"/>
          <line x1="${x2+AL}" y1="${by}" x2="${x2+5}" y2="${by}" stroke="${COMP}" stroke-width="2" marker-end="url(#ca)"/>
          <text x="${x1-AL/2-5}" y="${by-8}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" font-weight="bold" fill="${COMP}">N=${forceKN.toFixed(1)} kN</text>
          <text x="${x2+AL/2+5}" y="${by-8}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" font-weight="bold" fill="${COMP}">N=${forceKN.toFixed(1)} kN</text>`;
  } else if (loadKind === 'flexural') {
    const udlY = by - bh / 2 - 26;
    s += `<defs><marker id="ua" markerWidth="6" markerHeight="6" refX="3" refY="6" orient="auto"><path d="M0,0L3,6L6,0" fill="${FORCE}"/></marker></defs>
          <line x1="${x1}" y1="${udlY}" x2="${x2}" y2="${udlY}" stroke="${FORCE}" stroke-width="1.4"/>`;
    const n = 9;
    for (let i = 1; i <= n; i++) {
      const ax = x1 + i * (x2 - x1) / (n + 1);
      s += `<line x1="${ax}" y1="${udlY}" x2="${ax}" y2="${by-bh/2-2}" stroke="${FORCE}" stroke-width="1.1" marker-end="url(#ua)"/>`;
    }
    const wlbl = udl != null ? `w = ${udl.toFixed(2)} kN/m` : (forceKN != null ? `P = ${forceKN.toFixed(1)} kN` : '');
    s += `<text x="${(x1+x2)/2}" y="${udlY-5}" text-anchor="middle" font-size="8" font-family="Arial,sans-serif" font-weight="bold" fill="${FORCE}">${wlbl}</text>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;display:block">${s}</svg>`;
}

// ─── HTML building blocks ──────────────────────────────────────────────────────
function stepOpen(num: number, title: string, clause: string, status?: 'pass'|'fail'): string {
  const badge = status === 'pass'
    ? `<span style="font-size:8px;font-weight:900;color:#15803d;background:#dcfce7;padding:2px 7px;border-radius:3px;margin-left:auto">PASS ✓</span>`
    : status === 'fail'
    ? `<span style="font-size:8px;font-weight:900;color:#b91c1c;background:#fee2e2;padding:2px 7px;border-radius:3px;margin-left:auto">FAIL ✗</span>`
    : '';
  const hdrBg = status === 'pass' ? '#f0fdf4' : status === 'fail' ? '#fef2f2' : '#f8f8f8';
  const bdrClr = status === 'pass' ? '#4ade80' : status === 'fail' ? '#f87171' : '#e5e5e5';
  return `<div style="border:1px solid ${bdrClr};border-radius:4px;margin-bottom:8px;overflow:hidden;page-break-inside:avoid">
    <div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:${hdrBg};border-bottom:1px solid ${bdrClr}">
      <span style="width:20px;height:20px;background:#1a1a1a;color:#fff;font-size:9px;font-weight:900;display:flex;align-items:center;justify-content:center;border-radius:3px;flex-shrink:0">${num}</span>
      <span style="font-size:11px;font-weight:700;flex:1">${title}</span>
      <span style="font-size:7px;font-weight:700;color:#888;background:#e5e5e5;padding:2px 5px;border-radius:3px">${clause}</span>
      ${badge}
    </div>
    <div style="padding:8px 10px">`;
}
const stepClose = `</div></div>`;

function calcRow(desc: string, formula: string, sub: string, result: string, unit = '', isKey = false): string {
  const fH = formula ? mH(formula, true) : '';
  const sH = sub ? `<div style="opacity:0.6;transform:scale(0.88);transform-origin:center;margin-top:-2px">${mH(`=${sub}`, true)}</div>` : '';
  const bg = isKey ? 'background:#f0fdf4;' : '';
  const rc = isKey ? 'color:#15803d;font-size:13px;' : 'color:#1a1a1a;font-size:12px;';
  return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #f0f0f0;${bg}">
    <div style="font-size:10px;color:#666;min-width:110px">${desc}</div>
    <div style="flex:1;text-align:center">${fH}${sH}</div>
    <div style="font-family:monospace;font-weight:900;white-space:nowrap;padding:3px 10px;background:${isKey?'#dcfce7':'#f5f5f5'};border:1px solid ${isKey?'#4ade80':'#e5e5e5'};border-radius:3px;${rc}">${result}<span style="font-size:9px;font-weight:400;color:#888;margin-left:3px">${unit}</span></div>
  </div>`;
}

function dataRow(label: string, value: string): string {
  return `<div style="display:flex;justify-content:space-between;padding:3px 6px;border-bottom:1px solid #f0f0f0;font-size:10px">
    <span style="color:#666">${label}</span><span style="font-weight:700">${value}</span>
  </div>`;
}

function resultBox(isPass: boolean, utilStr: string, ned: string, nrd: string, label: string): string {
  const col = isPass ? '#15803d' : '#b91c1c';
  const bg  = isPass ? '#f0fdf4' : '#fef2f2';
  const bdr = isPass ? '#4ade80' : '#f87171';
  return `<div style="border:2px solid ${bdr};border-radius:6px;padding:14px 18px;margin-top:14px;background:${bg};display:flex;align-items:center;justify-content:space-between;page-break-inside:avoid">
    <div>
      <div style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#888;margin-bottom:4px">Utilization</div>
      <div style="font-size:36px;font-weight:900;font-style:italic;color:${col}">${utilStr}<span style="font-size:14px;font-weight:400;opacity:0.6;margin-left:2px">%</span></div>
    </div>
    <div style="text-align:center">
      <div style="font-size:10px;font-family:monospace">${mH(ned)} = ${mH(nrd)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:22px;font-weight:900;color:${col}">${isPass ? 'PASS ✓' : 'FAIL ✗'}</div>
      <div style="font-size:9px;color:#888;margin-top:2px">${label}</div>
    </div>
  </div>`;
}

// ─── Common report shell ───────────────────────────────────────────────────────
function shell(title: string, memberName: string, grade: string, refCode: string, body: string): string {
  const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/>
<title>${title} — ${memberName}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#fff}
@page{size:A4 portrait;margin:14mm 12mm}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.page{max-width:760px;margin:0 auto}
.katex-display{margin:2px 0!important}
</style>
</head><body><div class="page">
<!-- TITLE BLOCK -->
<div style="border:1.5px solid #1a1a1a;margin-bottom:12px">
  <div style="background:#1a1a1a;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center">
    <div>
      <div style="font-size:8px;opacity:0.6;letter-spacing:0.12em;text-transform:uppercase">EN 1993-1-1:2005 — Eurocode 3</div>
      <div style="font-size:14px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;margin-top:2px">${title}</div>
    </div>
    <div style="font-size:24px;font-weight:900;opacity:0.2;letter-spacing:0.04em">SteelEC3</div>
  </div>
  <div style="display:grid;grid-template-columns:repeat(5,1fr);border-top:1.5px solid #1a1a1a">
    ${[['Member',memberName],['Grade',grade],['Ref',refCode],['Date',date],['Sheet','1 of 1']].map(([k,v])=>`
    <div style="padding:5px 8px;border-right:1px solid #ddd">
      <div style="font-size:7px;font-weight:700;text-transform:uppercase;color:#999;letter-spacing:0.08em">${k}</div>
      <div style="font-size:11px;font-weight:700;margin-top:1px">${v}</div>
    </div>`).join('')}
  </div>
</div>
${body}
<!-- FOOTER -->
<div style="margin-top:16px;padding-top:5px;border-top:1px solid #ccc;display:flex;justify-content:space-between;font-size:7px;color:#999;font-weight:700;text-transform:uppercase;letter-spacing:0.08em">
  <span>SteelEC3 v1.0 — Kasun Samarasinghe — EN 1993-1-1:2005</span>
  <span>Generated ${date}</span>
</div>
</div>
<script>window.addEventListener('load',()=>{ setTimeout(()=>window.print(),400); })</script>
</body></html>`;
}

function openReport(html: string) {
  const w = window.open('', '_blank', 'width=900,height=1200');
  if (!w) { alert('Pop-up blocked. Please allow pop-ups for this site.'); return; }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

// ═══════════════════════════════════════════════════════════════════════════════
// TENSION REPORT
// ═══════════════════════════════════════════════════════════════════════════════
export function printTensionReport(
  inputs: TensionDesignInputs,
  R: TensionDesignResults,
  gammaM0: number,
  gammaM2: number,
  length: number,
  leftSupport: SupportT,
  rightSupport: SupportT
) {
  const s = inputs.section;
  const isBolted = inputs.connectionType === 'bolted';
  const stepBase = isBolted ? 0 : -1;

  const secSvg = sectionSvgStr(s);
  const elemSvg = elementSvgStr({ length, leftSupport, rightSupport, loadKind: 'tension', forceKN: R.nEd, sectionName: s.name });

  let body = '';

  // Drawings row
  body += `<div style="display:grid;grid-template-columns:250px 1fr;gap:10px;margin-bottom:12px">
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Cross-Section — ${s.type} ${s.name}</div>
      <div style="padding:8px">${secSvg}</div>
    </div>
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Element Diagram — Tension Member</div>
      <div style="padding:8px">${elemSvg}</div>
    </div>
  </div>`;

  // Step 1 — Material & Section
  body += stepOpen(1, 'Design Data — Material &amp; Section Properties', 'EN 1993-1-1 Cl 3.2');
  body += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0">
    ${dataRow(mH('f_y') + ' (yield strength)', `${R.fy} N/mm²`)}
    ${dataRow(mH('f_u') + ' (ultimate strength)', `${R.fu} N/mm²`)}
    ${dataRow(mH('A_g') + ' (gross area)', `${R.ag} mm²`)}
    ${dataRow(mH('\\gamma_{M0}'), `${gammaM0}`)}
    ${dataRow('Section', s.name + ' (' + s.type + ')')}
    ${dataRow(mH('\\gamma_{M2}'), `${gammaM2}`)}
    ${dataRow('Connection type', inputs.connectionType)}
    ${dataRow('Steel grade', inputs.grade)}
  </div>`;
  body += stepClose;

  // Step 2 — Design Force
  body += stepOpen(2, 'Design Axial Force (ULS)', 'EN 1990 Cl 6.4.3');
  body += calcRow('Combination', `N_{Ed} = 1.35\\,G_k + 1.5\\,Q_k`, `1.35\\times${inputs.gk} + 1.5\\times${inputs.qk}`, `${R.nEd.toFixed(1)}`, 'kN');
  body += stepClose;

  // Step 3 — Net area (bolted only)
  if (isBolted) {
    body += stepOpen(3, 'Hole Size &amp; Net Area', 'EN 1993-1-8 Cl 3.6, EC3-1-1 Cl 6.2.2.2');
    body += calcRow('Hole diameter', `d_0 = d + ${inputs.boltDiameter <= 24 ? '2' : '3'}`, `${inputs.boltDiameter} + ${inputs.boltDiameter <= 24 ? '2' : '3'}`, `${R.d0}`, 'mm');
    body += calcRow('Net area', `A_{net} = A_g - n\\cdot d_0\\cdot t`, `${R.ag} - ${inputs.numBoltsPerRow}\\times${R.d0}\\times${R.t_used}`, `${R.anet.toFixed(0)}`, 'mm²');
    body += stepClose;
  }

  // Step 4 — Plastic resistance
  body += stepOpen(3 + (isBolted ? 1 : 0), 'Design Plastic Resistance', 'EN 1993-1-1 Cl 6.2.3 Eq.(6.6)');
  body += calcRow('N<sub>pl,Rd</sub>', `N_{pl,Rd} = \\frac{A_g\\cdot f_y}{\\gamma_{M0}}`, `\\frac{${R.ag}\\times${R.fy}}{${gammaM0}\\times10^3}`, `${R.nPlRd.toFixed(1)}`, 'kN');
  body += stepClose;

  // Step 5 — Ultimate resistance
  body += stepOpen(4 + (isBolted ? 1 : 0), 'Design Ultimate Resistance (Net Section)', 'EN 1993-1-1 Cl 6.2.3 Eq.(6.7)');
  if (inputs.sectionConfig === 'angle-one-leg') {
    body += calcRow('β factor', `\\beta`, `${inputs.numBoltRows}\\text{ bolt rows}`, `${R.beta}`);
    body += calcRow('N<sub>u,Rd</sub>', `N_{u,Rd} = \\frac{\\beta\\cdot A_{net}\\cdot f_u}{\\gamma_{M2}}`, `\\frac{${R.beta}\\times${R.anet.toFixed(0)}\\times${R.fu}}{${gammaM2}\\times10^3}`, `${R.nURd.toFixed(1)}`, 'kN');
  } else {
    body += calcRow('N<sub>u,Rd</sub>', `N_{u,Rd} = \\frac{0.9\\cdot A_{net}\\cdot f_u}{\\gamma_{M2}}`, `\\frac{0.9\\times${R.anet.toFixed(0)}\\times${R.fu}}{${gammaM2}\\times10^3}`, `${R.nURd.toFixed(1)}`, 'kN');
  }
  body += stepClose;

  // Step 6 — Governing
  const govStep = 5 + (isBolted ? 1 : 0);
  body += stepOpen(govStep, 'Governing Design Resistance', 'EN 1993-1-1 Cl 6.2.3', R.isPass ? 'pass' : 'fail');
  body += calcRow('N<sub>t,Rd</sub>', `N_{t,Rd} = \\min\\left(N_{pl,Rd},\\;N_{u,Rd}\\right)`, `\\min(${R.nPlRd.toFixed(1)},\\;${R.nURd.toFixed(1)})`, `${R.ntRd.toFixed(1)}`, 'kN', true);
  body += stepClose;

  // Result box
  body += resultBox(
    R.isPass,
    (R.utilization * 100).toFixed(1),
    `\\frac{N_{Ed}}{N_{t,Rd}} = \\frac{${R.nEd.toFixed(1)}}{${R.ntRd.toFixed(1)}} = ${R.utilization.toFixed(3)}`,
    R.utilization.toFixed(3) + (R.isPass ? ' \\leq 1.0' : ' > 1.0'),
    'Tension resistance check — EN 1993-1-1 Cl 6.2.3'
  );

  openReport(shell('Tension Member Design', s.name, inputs.grade, `EC3-TEN-${s.name}`, body));
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPRESSION REPORT
// ═══════════════════════════════════════════════════════════════════════════════
export function printCompressionReport(
  inputs: CompressionDesignInputs,
  R: CompressionDesignResults,
  gammaM0: number,
  gammaM1: number
) {
  const s = inputs.section;
  const govAx = R[R.governingAxis];
  const length_mm = inputs.length * 1000;

  const secSvg = sectionSvgStr(s);
  const elemSvg = elementSvgStr({ length: length_mm, leftSupport: 'pinned', rightSupport: 'pinned', loadKind: 'compression', forceKN: inputs.nEd, sectionName: s.name });

  let body = '';

  // Drawings row
  body += `<div style="display:grid;grid-template-columns:250px 1fr;gap:10px;margin-bottom:12px">
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Cross-Section — ${s.type} ${s.name}</div>
      <div style="padding:8px">${secSvg}</div>
    </div>
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Element Diagram — Compression Member (Column)</div>
      <div style="padding:8px">${elemSvg}</div>
    </div>
  </div>`;

  // Step 1
  body += stepOpen(1, 'Material &amp; Section Properties', 'EN 1993-1-1 Cl 3.2, Table 3.1');
  body += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0">
    ${dataRow(mH('f_y'), `${R.fy} N/mm²`)}
    ${dataRow('Grade', inputs.grade)}
    ${dataRow(mH('A'), `${s.A} mm²`)}
    ${dataRow(mH('i_y'), `${s.iy} mm`)}
    ${dataRow(mH('i_z'), `${s.iz} mm`)}
    ${dataRow(mH('\\varepsilon=\\sqrt{235/f_y}'), R.epsilon.toFixed(3))}
    ${dataRow(mH('\\gamma_{M0}'), `${gammaM0}`)}
    ${dataRow(mH('\\gamma_{M1}'), `${gammaM1}`)}
  </div>`;
  body += stepClose;

  // Step 2 — cross-section resistance
  body += stepOpen(2, 'Cross-Section Resistance', 'EN 1993-1-1 Cl 6.2.4');
  body += calcRow('N<sub>c,Rd</sub>', `N_{c,Rd}=\\frac{A\\cdot f_y}{\\gamma_{M0}}`, `\\frac{${s.A}\\times${R.fy}}{${gammaM0}\\times10^3}`, `${R.ncRd.toFixed(1)}`, 'kN');
  const csPass = inputs.nEd <= R.ncRd;
  body += `<div style="margin-top:6px;padding:5px 8px;border-radius:3px;font-size:10px;font-weight:700;background:${csPass?'#f0fdf4':'#fef2f2'};color:${csPass?'#15803d':'#b91c1c'}">
    ${mH(`N_{Ed} = ${inputs.nEd}\\,\\text{kN} ${csPass?'\\leq':'>'} N_{c,Rd} = ${R.ncRd.toFixed(1)}\\,\\text{kN}`)} &nbsp; ${csPass ? '✓ OK' : '✗ Exceeds'}
  </div>`;
  body += stepClose;

  // Step 3 — λ1
  body += stepOpen(3, 'Reference Slenderness', 'EN 1993-1-1 Cl 6.3.1.3');
  body += calcRow('λ₁', `\\lambda_1=\\pi\\sqrt{\\frac{E}{f_y}}`, `\\pi\\sqrt{\\frac{210000}{${R.fy}}}`, R.lambda1.toFixed(2));
  body += stepClose;

  // Step 4 — buckling curves table
  body += stepOpen(4, 'Buckling Curve Selection &amp; Slenderness', 'EN 1993-1-1 Cl 6.3.1.2 Table 6.2');
  body += `<table style="width:100%;border-collapse:collapse;font-size:10px">
    <thead><tr style="background:#f5f5f5">
      ${['Axis','L<sub>cr</sub> (m)','i (mm)','λ = L<sub>cr</sub>/i','λ̄ = λ/λ₁','Curve','α','φ','χ'].map(h=>`<th style="padding:4px 6px;border:1px solid #e5e5e5;font-weight:700;text-align:left">${h}</th>`).join('')}
    </tr></thead>
    <tbody>
      ${[R.y, R.z].map(ax => `<tr style="${ax.axis===R.governingAxis?'background:#fffbeb;font-weight:700':''}">
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.axis}-${ax.axis}${ax.axis===R.governingAxis?' ★':''}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.lcr.toFixed(2)}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.axis==='y'?s.iy:s.iz}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.lambda.toFixed(1)}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.lambdaBar.toFixed(3)}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5;text-transform:uppercase">${ax.curve}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.alpha}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5">${ax.phi.toFixed(3)}</td>
        <td style="padding:4px 6px;border:1px solid #e5e5e5;color:#1d4ed8;font-weight:900">${ax.chi.toFixed(3)}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
  body += stepClose;

  // Step 5 — φ and χ
  body += stepOpen(5, 'Buckling Reduction Factor (Governing Axis)', 'EN 1993-1-1 Cl 6.3.1.2 Eq.(6.49)');
  body += calcRow('Φ', `\\Phi=0.5\\left[1+\\alpha(\\bar{\\lambda}-0.2)+\\bar{\\lambda}^{2}\\right]`,
    `0.5\\left[1+${govAx.alpha}\\left(${govAx.lambdaBar.toFixed(3)}-0.2\\right)+{${govAx.lambdaBar.toFixed(3)}}^{2}\\right]`,
    govAx.phi.toFixed(3));
  body += calcRow('χ', `\\chi=\\frac{1}{\\Phi+\\sqrt{\\Phi^{2}-\\bar{\\lambda}^{2}}}\\leq1.0`,
    `\\frac{1}{{${govAx.phi.toFixed(3)}}+\\sqrt{{${govAx.phi.toFixed(3)}}^{2}-{${govAx.lambdaBar.toFixed(3)}}^{2}}}`,
    govAx.chi.toFixed(3), '', true);
  body += stepClose;

  // Step 6 — Nb,Rd
  body += stepOpen(6, 'Design Buckling Resistance', 'EN 1993-1-1 Cl 6.3.1.1 Eq.(6.47)', R.isPass ? 'pass' : 'fail');
  body += calcRow('N<sub>b,Rd</sub>', `N_{b,Rd}=\\frac{\\chi\\cdot A\\cdot f_y}{\\gamma_{M1}}`,
    `\\frac{${R.chi_min.toFixed(3)}\\times${s.A}\\times${R.fy}}{${gammaM1}\\times10^3}`, `${R.nbRd.toFixed(1)}`, 'kN', true);
  body += stepClose;

  body += resultBox(
    R.isPass,
    (R.utilization * 100).toFixed(1),
    `\\frac{N_{Ed}}{N_{b,Rd}}=\\frac{${inputs.nEd}}{${R.nbRd.toFixed(1)}}=${R.utilization.toFixed(3)}`,
    R.utilization.toFixed(3) + (R.isPass ? '\\leq 1.0' : '> 1.0'),
    'Flexural buckling check — EN 1993-1-1 Cl 6.3.1'
  );

  openReport(shell('Compression Member Design', s.name, inputs.grade, `EC3-COMP-${s.name}`, body));
}

// ═══════════════════════════════════════════════════════════════════════════════
// FLEXURAL REPORT
// ═══════════════════════════════════════════════════════════════════════════════
export function printFlexuralReport(
  inputs: FlexuralDesignInputs,
  R: FlexuralDesignResults,
  gammaM0: number,
  gammaM1: number
) {
  const s = inputs.section;
  const length_mm = inputs.span * 1000;

  const secSvg = sectionSvgStr(s);
  const elemSvg = elementSvgStr({
    length: length_mm, leftSupport: 'pinned', rightSupport: 'pinned',
    loadKind: 'flexural',
    udl: inputs.loadingType === 'udl' ? R.wEd : undefined,
    forceKN: inputs.loadingType === 'point-mid' ? R.mEd : undefined,
    sectionName: s.name
  });

  const loadUnit = inputs.loadingType === 'udl' ? 'kN/m' : 'kN';
  const loadVal  = inputs.loadingType === 'udl' ? R.wEd.toFixed(2) : (R.wEd * inputs.span).toFixed(1);

  let body = '';

  body += `<div style="display:grid;grid-template-columns:250px 1fr;gap:10px;margin-bottom:12px">
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Cross-Section — ${s.type} ${s.name}</div>
      <div style="padding:8px">${secSvg}</div>
    </div>
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Element Diagram — Flexural Member (Beam)</div>
      <div style="padding:8px">${elemSvg}</div>
    </div>
  </div>`;

  // Step 1
  body += stepOpen(1, 'Material &amp; Section Properties', 'EN 1993-1-1 Cl 3.2');
  body += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0">
    ${dataRow(mH('f_y'), `${R.fy} N/mm²`)}
    ${dataRow('Grade', inputs.grade)}
    ${dataRow(mH('\\varepsilon'), R.epsilon.toFixed(3))}
    ${dataRow('Section class', `Class ${R.sectionClass}`)}
    ${dataRow(mH('W_y'), `${(R.Wy/1e3).toFixed(1)} ×10³ mm³`)}
    ${dataRow(mH('A_v'), `${R.Av.toFixed(0)} mm²`)}
    ${dataRow(mH('I_y'), `${(s.Iy/1e6).toFixed(1)} ×10⁶ mm⁴`)}
    ${dataRow('Span', `${inputs.span} m`)}
  </div>`;
  body += stepClose;

  // Step 2 — Design loads
  body += stepOpen(2, 'Design Loads (ULS)', 'EN 1990 Cl 6.4.3');
  if (inputs.loadingType === 'udl') {
    body += calcRow('w<sub>Ed</sub>', `w_{Ed}=1.35\\,g_k+1.5\\,q_k`, `1.35\\times${inputs.gk}+1.5\\times${inputs.qk}`, `${R.wEd.toFixed(2)}`, 'kN/m');
    body += calcRow('M<sub>Ed</sub>', `M_{Ed}=\\frac{w_{Ed}\\cdot L^2}{8}`, `\\frac{${R.wEd.toFixed(2)}\\times{${inputs.span}}^{2}}{8}`, `${R.mEd.toFixed(1)}`, 'kNm');
    body += calcRow('V<sub>Ed</sub>', `V_{Ed}=\\frac{w_{Ed}\\cdot L}{2}`, `\\frac{${R.wEd.toFixed(2)}\\times${inputs.span}}{2}`, `${R.vEd.toFixed(1)}`, 'kN');
  } else {
    body += calcRow('P<sub>Ed</sub>', `P_{Ed}=1.35\\,G_k+1.5\\,Q_k`, `1.35\\times${inputs.gk}+1.5\\times${inputs.qk}`, loadVal, loadUnit);
    body += calcRow('M<sub>Ed</sub>', `M_{Ed}=\\frac{P_{Ed}\\cdot L}{4}`, `\\frac{${loadVal}\\times${inputs.span}}{4}`, `${R.mEd.toFixed(1)}`, 'kNm');
    body += calcRow('V<sub>Ed</sub>', `V_{Ed}=\\frac{P_{Ed}}{2}`, `\\frac{${loadVal}}{2}`, `${R.vEd.toFixed(1)}`, 'kN');
  }
  body += stepClose;

  // Step 3 — Shear
  body += stepOpen(3, 'Shear Resistance', 'EN 1993-1-1 Cl 6.2.6');
  body += calcRow('V<sub>pl,Rd</sub>', `V_{pl,Rd}=\\frac{A_v\\cdot f_y}{\\sqrt{3}\\cdot\\gamma_{M0}}`,
    `\\frac{${R.Av.toFixed(0)}\\times${R.fy}}{\\sqrt{3}\\times${gammaM0}\\times10^3}`, `${R.vPlRd.toFixed(1)}`, 'kN', true);
  const shearUtil = R.utilization.shear;
  body += `<div style="margin-top:5px;padding:4px 8px;border-radius:3px;font-size:10px;font-weight:700;background:${shearUtil<=1?'#f0fdf4':'#fef2f2'};color:${shearUtil<=1?'#15803d':'#b91c1c'}">
    ${mH(`V_{Ed}/V_{pl,Rd} = ${R.vEd.toFixed(1)}/${R.vPlRd.toFixed(1)} = ${shearUtil.toFixed(3)} ${shearUtil<=1?'\\leq':'>'} 1.0`)} &nbsp; ${shearUtil<=1?'✓ OK':'✗ Exceeds'}
  </div>`;
  body += stepClose;

  // Step 4 — Moment
  body += stepOpen(4, 'Cross-Section Moment Resistance', 'EN 1993-1-1 Cl 6.2.5');
  const WyLabel = R.sectionClass <= 2 ? 'W_{pl,y}' : 'W_{el,y}';
  body += calcRow('M<sub>c,Rd</sub>', `M_{c,Rd}=\\frac{${WyLabel}\\cdot f_y}{\\gamma_{M0}}`,
    `\\frac{${(R.Wy/1e3).toFixed(0)}\\times10^3\\times${R.fy}}{${gammaM0}\\times10^6}`, `${R.mcRd.toFixed(1)}`, 'kNm', true);
  body += stepClose;

  // Step 5 — LTB
  body += stepOpen(5, inputs.isFullyRestrained ? 'Lateral-Torsional Buckling (Fully Restrained)' : 'Lateral-Torsional Buckling', 'EN 1993-1-1 Cl 6.3.2');
  if (inputs.isFullyRestrained) {
    body += `<div style="padding:6px 8px;background:#eff6ff;border-radius:3px;font-size:10px;color:#1d4ed8;font-weight:700">Member is fully laterally restrained — LTB does not govern. M<sub>b,Rd</sub> = M<sub>c,Rd</sub> = ${R.mcRd.toFixed(1)} kNm</div>`;
  } else {
    body += calcRow('M<sub>cr</sub>', `M_{cr}\\text{ (elastic critical)}`, '', `${R.mcr.toFixed(1)}`, 'kNm');
    body += calcRow('λ̄<sub>LT</sub>', `\\bar{\\lambda}_{LT}=\\sqrt{\\frac{W_y\\cdot f_y}{M_{cr}}}`,
      `\\sqrt{\\frac{${(R.Wy/1e3).toFixed(0)}\\times10^3\\times${R.fy}}{${R.mcr.toFixed(1)}\\times10^6}}`, R.lambdaBarLT.toFixed(3));
    body += calcRow('Φ<sub>LT</sub>', `\\Phi_{LT}=0.5\\left[1+0.34(\\bar{\\lambda}_{LT}-0.2)+\\bar{\\lambda}_{LT}^{2}\\right]`,
      `0.5\\left[1+0.34\\left(${R.lambdaBarLT.toFixed(3)}-0.2\\right)+{${R.lambdaBarLT.toFixed(3)}}^{2}\\right]`, R.phiLT.toFixed(3));
    body += calcRow('χ<sub>LT</sub>', `\\chi_{LT}=\\frac{1}{\\Phi_{LT}+\\sqrt{\\Phi_{LT}^{2}-\\bar{\\lambda}_{LT}^{2}}}`,
      `\\frac{1}{{${R.phiLT.toFixed(3)}}+\\sqrt{{${R.phiLT.toFixed(3)}}^{2}-{${R.lambdaBarLT.toFixed(3)}}^{2}}}`, R.chiLT.toFixed(3), '', true);
    body += calcRow('M<sub>b,Rd</sub>', `M_{b,Rd}=\\chi_{LT}\\cdot M_{c,Rd}`,
      `${R.chiLT.toFixed(3)}\\times${R.mcRd.toFixed(1)}`, `${R.mbRd.toFixed(1)}`, 'kNm', true);
  }
  body += stepClose;

  // Step 6 — Deflection
  const dPass = R.utilization.deflection <= 1.0;
  body += stepOpen(6, 'Serviceability — Deflection Check (SLS)', 'EN 1993-1-1 NA, L/360', dPass ? 'pass' : 'fail');
  body += calcRow('δ<sub>limit</sub>', `\\delta_{lim}=L/360`, `${(inputs.span*1000).toFixed(0)}/360`, `${R.deltaLimit.toFixed(1)}`, 'mm');
  body += calcRow('δ<sub>max</sub>', inputs.loadingType === 'udl'
    ? `\\delta_{max}=\\frac{5\\,w_{SLS}\\,L^4}{384\\,E\\,I_y}`
    : `\\delta_{max}=\\frac{P_{SLS}\\,L^3}{48\\,E\\,I_y}`,
    '', `${R.deltaMax.toFixed(1)}`, 'mm', true);
  body += `<div style="margin-top:5px;padding:4px 8px;border-radius:3px;font-size:10px;font-weight:700;background:${dPass?'#f0fdf4':'#fef2f2'};color:${dPass?'#15803d':'#b91c1c'}">
    δ = ${R.deltaMax.toFixed(1)} mm &nbsp; ${dPass?'≤':'>'} &nbsp; δ<sub>lim</sub> = ${R.deltaLimit.toFixed(1)} mm &nbsp; ${dPass?'✓ OK':'✗ Exceeds'}
  </div>`;
  body += stepClose;

  // Summary utilization
  body += `<div style="background:#f8f8f8;border:1px solid #e5e5e5;border-radius:4px;padding:10px;margin-bottom:10px">
    <div style="font-size:8px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;margin-bottom:8px">Utilization Summary</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">
      ${[
        ['Moment', R.utilization.moment],
        ['Shear', R.utilization.shear],
        ['LTB', R.utilization.buckling],
        ['Deflection', R.utilization.deflection],
      ].map(([k, v]) => {
        const vn = v as number;
        const c = vn <= 1 ? '#15803d' : '#b91c1c';
        const bg = vn <= 1 ? '#f0fdf4' : '#fef2f2';
        return `<div style="background:${bg};border-radius:4px;padding:6px;text-align:center">
          <div style="font-size:8px;color:#888;font-weight:700;text-transform:uppercase">${k}</div>
          <div style="font-size:20px;font-weight:900;color:${c};font-style:italic">${(vn*100).toFixed(1)}<span style="font-size:10px;opacity:0.6">%</span></div>
        </div>`;
      }).join('')}
    </div>
  </div>`;

  const overallUtil = R.utilization.overall;
  body += resultBox(
    R.isPass,
    (overallUtil * 100).toFixed(1),
    `\\frac{M_{Ed}}{M_{b,Rd}}=\\frac{${R.mEd.toFixed(1)}}{${R.mbRd.toFixed(1)}}=${R.utilization.moment.toFixed(3)}`,
    R.utilization.moment.toFixed(3) + (R.isPass ? '\\leq 1.0' : '> 1.0'),
    'Flexural design check — EN 1993-1-1 Cl 6.3.2'
  );

  openReport(shell('Flexural Member Design (Beam)', s.name, inputs.grade, `EC3-FLEX-${s.name}`, body));
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMBINED ACTIONS REPORT
// ═══════════════════════════════════════════════════════════════════════════════
export function printCombinedReport(
  inputs: CombinedDesignInputs,
  R: CombinedDesignResults,
  gammaM0: number,
  gammaM1: number
) {
  const s = inputs.section;
  const length_mm = inputs.length * 1000;

  const secSvg = sectionSvgStr(s);
  const elemSvg = elementSvgStr({ length: length_mm, leftSupport: 'pinned', rightSupport: 'pinned', loadKind: 'compression', forceKN: inputs.nEd, sectionName: s.name });

  let body = '';

  body += `<div style="display:grid;grid-template-columns:250px 1fr;gap:10px;margin-bottom:12px">
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Cross-Section — ${s.type} ${s.name}</div>
      <div style="padding:8px">${secSvg}</div>
    </div>
    <div style="border:1px solid #e5e5e5;border-radius:4px;overflow:hidden">
      <div style="font-size:7px;font-weight:900;text-transform:uppercase;letter-spacing:0.12em;color:#888;padding:4px 8px;background:#f8f8f8;border-bottom:1px solid #e5e5e5">Element Diagram — Combined Loading</div>
      <div style="padding:8px">${elemSvg}</div>
    </div>
  </div>`;

  // Step 1 — Design actions
  body += stepOpen(1, 'Design Actions', 'EN 1993-1-1 Cl 6.3.3');
  body += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0">
    ${dataRow(mH('N_{Ed}'), `${inputs.nEd} kN`)}
    ${dataRow(mH('M_{y,Ed}'), `${inputs.myEd} kNm`)}
    ${dataRow(mH('M_{z,Ed}'), `${inputs.mzEd} kNm`)}
    ${dataRow('Length L', `${inputs.length} m`)}
    ${dataRow('Grade', inputs.grade)}
    ${dataRow(mH('f_y'), `${R.fy} N/mm²`)}
  </div>`;
  body += stepClose;

  // Step 2 — Individual resistances
  body += stepOpen(2, 'Individual Member Resistances', 'EN 1993-1-1 Cl 6.3.1 &amp; 6.3.2');
  body += `<table style="width:100%;border-collapse:collapse;font-size:10px">
    <thead><tr style="background:#f5f5f5">
      ${['Quantity','Value','Unit'].map(h=>`<th style="padding:4px 8px;border:1px solid #e5e5e5;font-weight:700;text-align:left">${h}</th>`).join('')}
    </tr></thead>
    <tbody>
      ${[
        [mH('N_{b,Rd,y}') + ' (y-axis buckling)', R.NbRd_y.toFixed(1), 'kN'],
        [mH('N_{b,Rd,z}') + ' (z-axis buckling)', R.NbRd_z.toFixed(1), 'kN'],
        [mH('M_{c,Rd}') + ' (cross-section)', R.McRd.toFixed(1), 'kNm'],
        [mH('M_{b,Rd}') + ' (LTB resistance)', R.MbRd.toFixed(1), 'kNm'],
        [mH('M_{z,Rd}'), R.MzRd.toFixed(1), 'kNm'],
        [mH('\\chi_{LT}'), R.chiLT.toFixed(3), '—'],
      ].map(([k,v,u])=>`<tr><td style="padding:4px 8px;border:1px solid #e5e5e5">${k}</td><td style="padding:4px 8px;border:1px solid #e5e5e5;font-weight:700;font-family:monospace">${v}</td><td style="padding:4px 8px;border:1px solid #e5e5e5;color:#666">${u}</td></tr>`).join('')}
    </tbody>
  </table>`;
  body += stepClose;

  // Step 3 — Interaction factors
  body += stepOpen(3, 'Interaction Factors (Annex B — Method 2)', 'EN 1993-1-1 Annex B');
  body += `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:4px">
    ${[
      [mH('k_{yy}'), R.kyy.toFixed(3)],
      [mH('k_{yz}'), R.kyz.toFixed(3)],
      [mH('k_{zy}'), R.kzy.toFixed(3)],
      [mH('k_{zz}'), R.kzz.toFixed(3)],
    ].map(([k,v])=>`<div style="background:#f5f5f5;border-radius:4px;padding:6px;text-align:center;border:1px solid #e5e5e5">
      <div style="font-size:10px;color:#666">${k}</div>
      <div style="font-size:14px;font-weight:900;font-family:monospace">${v}</div>
    </div>`).join('')}
  </div>`;
  body += stepClose;

  // Step 4 — Interaction equations
  const u1p = R.utilization1 <= 1;
  const u2p = R.utilization2 <= 1;
  body += stepOpen(4, 'Interaction Checks', 'EN 1993-1-1 Cl 6.3.3 Eq.(6.61) &amp; Eq.(6.62)', R.isPass ? 'pass' : 'fail');
  // Equation 6.61
  body += `<div style="margin-bottom:8px">
    <div style="font-size:9px;font-weight:700;text-transform:uppercase;color:#888;margin-bottom:4px">Equation 6.61 (y-y axis)</div>
    <div style="text-align:center">${mH(`\\frac{N_{Ed}}{N_{b,Rd,y}} + k_{yy}\\frac{M_{y,Ed}}{M_{b,Rd}} + k_{yz}\\frac{M_{z,Ed}}{M_{z,Rd}}`, true)}</div>
    <div style="text-align:center;margin-top:4px">${mH(`= \\frac{${inputs.nEd}}{${R.NbRd_y.toFixed(1)}} + ${R.kyy.toFixed(3)}\\times\\frac{${inputs.myEd}}{${R.MbRd.toFixed(1)}} + ${R.kyz.toFixed(3)}\\times\\frac{${inputs.mzEd}}{${R.MzRd.toFixed(1)}} = ${R.utilization1.toFixed(3)}`, true)}</div>
    <div style="margin-top:5px;padding:4px 8px;border-radius:3px;font-size:10px;font-weight:700;background:${u1p?'#f0fdf4':'#fef2f2'};color:${u1p?'#15803d':'#b91c1c'}">
      ${R.utilization1.toFixed(3)} ${u1p ? '≤' : '>'} 1.0 &nbsp; ${u1p ? '✓ Eq.(6.61) satisfied' : '✗ Eq.(6.61) not satisfied'}
    </div>
  </div>`;
  // Equation 6.62
  body += `<div>
    <div style="font-size:9px;font-weight:700;text-transform:uppercase;color:#888;margin-bottom:4px">Equation 6.62 (z-z axis)</div>
    <div style="text-align:center">${mH(`\\frac{N_{Ed}}{N_{b,Rd,z}} + k_{zy}\\frac{M_{y,Ed}}{M_{b,Rd}} + k_{zz}\\frac{M_{z,Ed}}{M_{z,Rd}}`, true)}</div>
    <div style="text-align:center;margin-top:4px">${mH(`= \\frac{${inputs.nEd}}{${R.NbRd_z.toFixed(1)}} + ${R.kzy.toFixed(3)}\\times\\frac{${inputs.myEd}}{${R.MbRd.toFixed(1)}} + ${R.kzz.toFixed(3)}\\times\\frac{${inputs.mzEd}}{${R.MzRd.toFixed(1)}} = ${R.utilization2.toFixed(3)}`, true)}</div>
    <div style="margin-top:5px;padding:4px 8px;border-radius:3px;font-size:10px;font-weight:700;background:${u2p?'#f0fdf4':'#fef2f2'};color:${u2p?'#15803d':'#b91c1c'}">
      ${R.utilization2.toFixed(3)} ${u2p ? '≤' : '>'} 1.0 &nbsp; ${u2p ? '✓ Eq.(6.62) satisfied' : '✗ Eq.(6.62) not satisfied'}
    </div>
  </div>`;
  body += stepClose;

  body += resultBox(
    R.isPass,
    (R.overallUtilization * 100).toFixed(1),
    `\\max\\left(${R.utilization1.toFixed(3)},\\;${R.utilization2.toFixed(3)}\\right) = ${R.overallUtilization.toFixed(3)}`,
    R.overallUtilization.toFixed(3) + (R.isPass ? '\\leq 1.0' : '> 1.0'),
    'Combined actions check — EN 1993-1-1 Cl 6.3.3 Eq.(6.61) &amp; (6.62)'
  );

  openReport(shell('Combined Actions Design', s.name, inputs.grade, `EC3-COMB-${s.name}`, body));
}
