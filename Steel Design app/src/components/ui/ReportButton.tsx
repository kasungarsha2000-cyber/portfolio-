import React from 'react';
import { FileText, Loader2 } from 'lucide-react';

interface ReportButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
}

export default function ReportButton({ onClick, loading = false, label = 'Generate PDF Report' }: ReportButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl font-bold text-sm transition-all hover:brightness-110 hover:shadow-lg active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      style={{
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
        color: '#e2e8f0',
        border: '1px solid rgba(255,255,255,0.12)',
        letterSpacing: '0.05em',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      {loading
        ? <Loader2 size={17} className="animate-spin shrink-0" />
        : <FileText size={17} className="shrink-0" style={{ color: '#60a5fa' }} />
      }
      <span className="uppercase tracking-widest text-xs">{label}</span>
    </button>
  );
}
