import { useSteelStore } from '@/store/steelStore';
import { Shield, Database, Zap } from 'lucide-react';

export default function StatusBar() {
  const { activeModule, steelGrade, gammaM0, gammaM1 } = useSteelStore();

  return (
    <footer
      className="h-8 flex items-center justify-between px-4 text-[10px] uppercase tracking-wider fixed bottom-0 left-0 right-0 z-50"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border)',
        color: 'var(--color-text-muted)',
      }}
    >
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-1.5">
          <Database size={12} style={{ color: 'var(--color-accent)' }} />
          <span>Active Module: <span className="font-bold" style={{ color: 'var(--color-text)' }}>{activeModule}</span></span>
        </div>
        <div className="flex items-center gap-1.5 border-l pl-6 h-4" style={{ borderColor: 'var(--color-border)' }}>
          <Zap size={12} style={{ color: 'var(--color-accent)' }} />
          <span>Grade: <span className="font-bold" style={{ color: 'var(--color-text)' }}>{steelGrade}</span></span>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Shield size={12} style={{ color: 'var(--color-accent)' }} />
            <span>γM0: <span className="font-bold" style={{ color: 'var(--color-text)' }}>{gammaM0.toFixed(2)}</span></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield size={12} style={{ color: 'var(--color-accent)' }} />
            <span>γM1: <span className="font-bold" style={{ color: 'var(--color-text)' }}>{gammaM1.toFixed(2)}</span></span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 border-l pl-6 h-4" style={{ borderColor: 'var(--color-border)' }}>
          <span style={{ color: 'var(--color-accent)' }}>Ready</span>
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
        </div>
      </div>
    </footer>
  );
}
