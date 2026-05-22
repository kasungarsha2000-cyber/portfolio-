import React from 'react';
import { useResultsStore } from '@/store/resultsStore';
import { useSteelStore } from '@/store/steelStore';
import { ExportService } from '@/utils/ExportService';
import { FileText, Download, Trash2, CheckCircle, Info, AlertCircle, Calendar, Hash, Cpu } from 'lucide-react';

const BLUE = 'var(--color-accent)';

export default function ExportPage() {
  const { designedMembers, clearResults } = useResultsStore();
  const project = useSteelStore();
  const hasMembers = designedMembers.length > 0;

  const handleExport = async () => {
    if (!hasMembers) return;
    await ExportService.generateWordDoc(project, designedMembers);
  };

  const summaryItems = [
    { label: 'Project',        value: project.activeProject.name,                     icon: FileText },
    { label: 'Members',        value: String(designedMembers.length),                  icon: Hash },
    { label: 'Steel Grade',    value: project.steelGrade,                              icon: Cpu },
    { label: 'Standard',       value: 'EN 1993-1-1:2005',                              icon: Info },
    { label: 'Partial Factors',value: 'γM0=1.0  γM1=1.0',                             icon: AlertCircle },
    { label: 'Date',           value: new Date().toLocaleDateString('en-GB'),          icon: Calendar },
  ];

  const checklist = [
    'Cover page with project details and engineer info',
    'Load combination calculations (EN 1990)',
    'Step-by-step member design calculations',
    'All EC3 equation references with clause numbers',
    'Bending moment and shear force diagrams',
    'Pass/Fail summary for all limit state checks',
  ];

  const cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-surface-2)',
    borderRadius: '12px',
    border: '1px solid var(--color-border)',
    padding: '24px',
    boxShadow: 'var(--shadow-sm)',
  };

  return (
    <div style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px', paddingBottom: '40px' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: '12px', margin: 0 }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: 'var(--color-accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileText size={22} style={{ color: 'var(--color-accent)' }} />
          </div>
          Export Project Results
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--color-text-muted)', marginTop: '6px', marginLeft: '52px' }}>
          Generate a professional structural calculation report in Word format.
        </p>
      </div>

      {/* Summary card */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Info size={16} style={{ color: 'var(--color-accent)' }} />
          Report Summary
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
          {summaryItems.map(item => (
            <div key={item.label} style={{ backgroundColor: 'var(--color-surface-3)', borderRadius: '8px', padding: '12px 14px', border: '1px solid var(--color-border)' }}>
              <p style={{ fontSize: '10px', color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>{item.label}</p>
              <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginTop: '4px', marginBottom: 0 }}>{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* What's included card */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '16px' }}>
          What's included in the report
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {checklist.map(item => (
            <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CheckCircle size={16} style={{ color: '#4ade80', flexShrink: 0 }} />
              <span style={{ fontSize: '14px', color: 'var(--color-text-muted)' }}>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Member list */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>
            Members to Include ({designedMembers.length})
          </h2>
          {hasMembers && (
            <button
              onClick={clearResults}
              style={{ fontSize: '12px', fontWeight: 700, color: '#f87171', backgroundColor: 'transparent', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: '6px' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(248,113,113,0.12)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              Clear All
            </button>
          )}
        </div>

        {!hasMembers ? (
          <div style={{
            backgroundColor: 'var(--color-surface-3)',
            border: '2px dashed var(--color-border)',
            borderRadius: '12px',
            padding: '40px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '12px',
          }}>
            <FileText size={40} style={{ color: 'var(--color-border)' }} />
            <div>
              <p style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text-muted)', margin: 0 }}>No members designed yet</p>
              <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '4px', opacity: 0.7 }}>Go to a design module and click "Save Design" to add members here.</p>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {designedMembers.map((member) => (
              <div
                key={member.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 16px',
                  backgroundColor: 'var(--color-surface-3)',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '8px', backgroundColor: 'rgba(74,222,128,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircle size={18} style={{ color: '#4ade80' }} />
                  </div>
                  <div>
                    <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', margin: 0 }}>{member.title}</p>
                    <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                      {member.type} · {new Date(member.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 800, color: '#4ade80', backgroundColor: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: '999px', padding: '2px 8px', textTransform: 'uppercase' }}>
                    PASS
                  </span>
                  <button
                    style={{ padding: '6px', backgroundColor: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', borderRadius: '6px' }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.backgroundColor = 'rgba(248,113,113,0.12)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Export button */}
      <button
        onClick={handleExport}
        disabled={!hasMembers}
        style={{
          width: '100%',
          padding: '16px',
          borderRadius: '12px',
          border: 'none',
          fontSize: '15px',
          fontWeight: 800,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          cursor: hasMembers ? 'pointer' : 'not-allowed',
          backgroundColor: hasMembers ? 'var(--color-accent)' : 'var(--color-surface-4)',
          color: hasMembers ? '#fff' : 'var(--color-text-muted)',
          boxShadow: hasMembers ? '0 4px 16px rgba(34,197,94,0.3)' : 'none',
          transition: 'all 0.15s ease',
        }}
        onMouseEnter={(e) => hasMembers && (e.currentTarget.style.backgroundColor = 'var(--color-accent-h)')}
        onMouseLeave={(e) => hasMembers && (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}
      >
        <Download size={20} />
        Export to Word (.docx)
      </button>

    </div>
  );
}
