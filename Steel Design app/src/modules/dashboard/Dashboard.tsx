import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSteelStore } from '@/store/steelStore';
import { useResultsStore } from '@/store/resultsStore';
import {
  ArrowUp, ArrowDown, Activity, Combine,
  Layers, Box, FileText, ChevronRight,
  Zap, BookOpen, TrendingUp, Shield
} from 'lucide-react';

const quickActions = [
  {
    title: 'Tension Member',
    description: 'Verify axial tension resistance per EC3 Cl 6.2.3',
    icon: ArrowUp,
    path: '/tension',
    color: '#22c55e',
    bg: 'rgba(34,197,94,0.12)',
  },
  {
    title: 'Beam Design',
    description: 'Flexural & LTB checks per EC3 Cl 6.2.5 & 6.3.2',
    icon: Activity,
    path: '/flexural',
    color: '#a78bfa',
    bg: 'rgba(167,139,250,0.12)',
  },
  {
    title: 'Column Design',
    description: 'Buckling resistance per EC3 Cl 6.3.1',
    icon: ArrowDown,
    path: '/compression',
    color: '#4ade80',
    bg: 'rgba(74,222,128,0.12)',
  },
  {
    title: 'Combined Actions',
    description: 'Beam-column interaction per EC3 Cl 6.3.3',
    icon: Combine,
    path: '/combined',
    color: '#fbbf24',
    bg: 'rgba(251,191,36,0.12)',
  },
  {
    title: 'Load Combinations',
    description: 'EN 1990 ULS and SLS combination rules',
    icon: Layers,
    path: '/loads',
    color: '#f87171',
    bg: 'rgba(248,113,113,0.12)',
  },
  {
    title: 'Structure Modeler',
    description: 'Visual 2D frame modeler with node/member tools',
    icon: Box,
    path: '/modeler',
    color: '#60a5fa',
    bg: 'rgba(96,165,250,0.12)',
  },
];

const ec3Constants = [
  { label: 'γM0 (Cross-section)',   value: '1.0' },
  { label: 'γM1 (Member stability)', value: '1.0' },
  { label: 'γM2 (Net fracture)',     value: '1.25' },
  { label: "E (Young's Modulus)",    value: '210,000 N/mm²' },
  { label: 'G (Shear Modulus)',      value: '81,000 N/mm²' },
  { label: 'ν (Poisson\'s ratio)',   value: '0.3' },
];

const steelGrades = [
  { grade: 'S235', fy: 235, fu: 360, color: '#8b949e' },
  { grade: 'S275', fy: 275, fu: 430, color: '#60a5fa' },
  { grade: 'S355', fy: 355, fu: 510, color: '#4ade80' },
  { grade: 'S420', fy: 420, fu: 520, color: '#fbbf24' },
  { grade: 'S460', fy: 460, fu: 550, color: '#f87171' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { activeProject, steelGrade } = useSteelStore();
  const { designedMembers } = useResultsStore();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}>

      {/* Welcome Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--color-surface) 0%, var(--color-surface-2) 50%, var(--color-surface-3) 100%)',
          borderRadius: '16px',
          padding: '36px 40px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '24px',
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        {/* background decoration */}
        <div style={{ position: 'absolute', right: -40, top: -40, width: 200, height: 200, borderRadius: '50%', backgroundColor: 'var(--color-accent-bg)' }} />
        <div style={{ position: 'absolute', right: 60, bottom: -60, width: 280, height: 280, borderRadius: '50%', backgroundColor: 'var(--color-accent-bg)', opacity: 0.5 }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span style={{
              backgroundColor: 'var(--color-accent)',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 800,
              letterSpacing: '0.15em',
              padding: '3px 10px',
              borderRadius: '999px',
              textTransform: 'uppercase',
            }}>
              EN 1993-1-1:2005
            </span>
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 900, color: 'var(--color-text)', margin: 0, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
            SteelEC3 Design Suite
          </h1>
          <p style={{ fontSize: '15px', color: 'var(--color-text-muted)', marginTop: '8px', fontWeight: 400, maxWidth: '480px' }}>
            Professional structural steel design to Eurocode 3 — step-by-step calculations, visual diagrams, and Word report export.
          </p>
          <div style={{ display: 'flex', gap: '20px', marginTop: '20px' }}>
            {[
              { label: 'Project', value: activeProject.name },
              { label: 'Grade',   value: steelGrade },
              { label: 'Members', value: String(designedMembers.length) },
            ].map(stat => (
              <div key={stat.label}>
                <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>{stat.label}</p>
                <p style={{ fontSize: '20px', fontWeight: 900, color: 'var(--color-text)', margin: 0 }}>{stat.value}</p>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => navigate('/tension')}
          style={{
            position: 'relative', zIndex: 1,
            backgroundColor: 'var(--color-accent)',
            color: '#fff',
            border: 'none',
            padding: '14px 24px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 20px rgba(34,197,94,0.3)',
            whiteSpace: 'nowrap',
          }}
        >
          <Zap size={18} style={{ color: '#fff' }} />
          Start Designing
        </button>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <TrendingUp size={18} style={{ color: 'var(--color-accent)' }} />
          Quick Start
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
          {quickActions.map((action) => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              style={{
                backgroundColor: 'var(--color-surface-2)',
                border: '1px solid var(--color-border)',
                borderRadius: '12px',
                padding: '20px',
                cursor: 'pointer',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '14px',
                transition: 'all 0.15s ease',
                boxShadow: 'var(--shadow-sm)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = 'var(--shadow-md)';
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.borderColor = action.color;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.borderColor = 'var(--color-border)';
              }}
            >
              <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: action.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <action.icon size={20} style={{ color: action.color }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>{action.title}</p>
                  <ChevronRight size={15} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                </div>
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: '4px 0 0 0', lineHeight: 1.5 }}>{action.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom row: EC3 Reference + Steel Grades */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', flexWrap: 'wrap' }}>

        {/* EC3 Constants */}
        <div style={{ backgroundColor: 'var(--color-surface-2)', borderRadius: '12px', border: '1px solid var(--color-border)', padding: '24px', boxShadow: 'var(--shadow-sm)', minWidth: 0 }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={16} style={{ color: 'var(--color-accent)' }} />
            EC3 Design Constants
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {ec3Constants.map(c => (
              <div key={c.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '10px', borderBottom: '1px solid var(--color-surface-4)' }}>
                <span style={{ fontSize: '13px', color: 'var(--color-text-muted)', fontWeight: 500 }}>{c.label}</span>
                <span style={{ fontSize: '13px', color: 'var(--color-text)', fontWeight: 800, fontFamily: 'monospace' }}>{c.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Steel Grades Table */}
        <div style={{ backgroundColor: 'var(--color-surface-2)', borderRadius: '12px', border: '1px solid var(--color-border)', padding: '24px', boxShadow: 'var(--shadow-sm)', minWidth: 0 }}>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={16} style={{ color: 'var(--color-accent)' }} />
            Steel Grade Reference (t ≤ 40mm)
          </h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--color-surface-3)' }}>
                {['Grade', 'fy (N/mm²)', 'fu (N/mm²)'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontSize: '10px', fontWeight: 800, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--color-border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steelGrades.map((g, i) => (
                <tr
                  key={g.grade}
                  style={{
                    backgroundColor: i % 2 === 0 ? 'var(--color-surface-2)' : 'var(--color-table-alt)',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{ backgroundColor: 'var(--color-surface-4)', color: g.color, fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>
                      {g.grade}
                    </span>
                  </td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--color-text)' }}>{g.fy}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>{g.fu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
