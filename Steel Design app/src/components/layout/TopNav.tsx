import React, { useState } from 'react';
import { Bell, User, Plus, Menu, ChevronRight, Home, Sun, Moon } from 'lucide-react';
import { useSteelStore } from '@/store/steelStore';
import type { SteelGrade } from '@/store/steelStore';
import { useLocation } from 'react-router-dom';

const pathLabels: Record<string, string> = {
  '/':             'Dashboard',
  '/modeler':      'Structure Modeler',
  '/loads':        'Load Combinations',
  '/tension':      'Tension Members',
  '/compression':  'Compression Members',
  '/flexural':     'Flexural Design',
  '/combined':     'Combined Actions',
  '/cross-section':'Section Classification',
  '/results':      'Results Summary',
  '/export':       'Export Report',
};

export default function TopNav() {
  const {
    activeProject, steelGrade, setSteelGrade,
    createNewProject, updateProjectName,
    theme, toggleTheme,
  } = useSteelStore();

  const location = useLocation();
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName]           = useState(activeProject.name);

  const grades: SteelGrade[] = ['S235', 'S275', 'S355', 'S420', 'S460'];
  const pageName = pathLabels[location.pathname] || 'SteelEC3';

  const handleNameSubmit = () => {
    updateProjectName(tempName);
    setIsEditingName(false);
  };

  const isDark = theme === 'dark';

  return (
    <header
      className="flex items-center justify-between px-4 md:px-6 sticky top-0 z-40"
      style={{
        height: '56px',
        backgroundColor: 'var(--color-surface-2)',
        borderBottom: '1px solid var(--color-border)',
        boxShadow: 'var(--shadow-sm)',
        transition: 'background-color 0.25s ease, border-color 0.25s ease',
      }}
    >
      {/* Left: breadcrumb */}
      <div className="flex items-center gap-2">
        <button className="md:hidden p-2 rounded-md" style={{ color: 'var(--color-text-muted)' }}>
          <Menu size={20} />
        </button>
        <div className="hidden md:flex items-center gap-1.5" style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>
          <Home size={13} />
          <ChevronRight size={11} />
          <span style={{ color: 'var(--color-text)', fontWeight: 600 }}>{pageName}</span>
        </div>
      </div>

      {/* Center: project name */}
      <div className="flex-1 flex justify-center px-4">
        {isEditingName ? (
          <input
            autoFocus
            className="text-sm font-bold text-center rounded px-2 py-0.5 focus:outline-none w-48 md:w-64"
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1.5px solid var(--color-accent)',
              color: 'var(--color-text)',
            }}
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
            onBlur={handleNameSubmit}
            onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
          />
        ) : (
          <h2
            onClick={() => { setTempName(activeProject.name); setIsEditingName(true); }}
            className="text-sm font-bold cursor-pointer truncate px-2 py-0.5 rounded transition-colors hover:underline"
            style={{ color: 'var(--color-text)', maxWidth: '200px', textAlign: 'center' }}
            title="Click to rename project"
          >
            {activeProject.name}
          </h2>
        )}
      </div>

      {/* Right: grade picker + theme toggle + actions */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* Grade toggle — desktop only */}
        <div
          className="hidden lg:flex items-center p-1 rounded-full"
          style={{ backgroundColor: 'var(--color-surface-4)', border: '1px solid var(--color-border)' }}
        >
          {grades.map((grade) => (
            <button
              key={grade}
              onClick={() => setSteelGrade(grade)}
              className="px-2.5 py-1 rounded-full transition-all"
              style={{
                fontSize: '10px',
                fontWeight: 800,
                backgroundColor: steelGrade === grade ? 'var(--color-accent)' : 'transparent',
                color: steelGrade === grade ? '#fff' : 'var(--color-text-muted)',
                letterSpacing: '0.03em',
              }}
            >
              {grade}
            </button>
          ))}
        </div>

        {/* Theme toggle button */}
        <button
          id="theme-toggle-btn"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex items-center justify-center rounded-full transition-all"
          style={{
            width: 36, height: 36,
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-surface-2)',
            color: isDark ? '#fbbf24' : '#6366f1',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-4)')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-2)')}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* New project */}
        <button
          onClick={createNewProject}
          className="hidden sm:flex items-center gap-1.5 rounded-lg transition-colors active:scale-95"
          style={{
            backgroundColor: 'var(--color-accent)',
            color: '#fff',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: 700,
            boxShadow: '0 1px 4px rgba(34,197,94,0.3)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent-h)')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}
        >
          <Plus size={14} />
          <span>New Project</span>
        </button>

        <div style={{ width: 1, height: 20, backgroundColor: 'var(--color-border)' }} />

        {/* Bell + User */}
        <div className="flex items-center gap-1.5">
          <button
            className="relative flex items-center justify-center rounded-full transition-colors"
            style={{ width: 36, height: 36, border: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-2)', color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-4)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-2)')}
          >
            <Bell size={16} />
            <span
              className="absolute rounded-full border-2"
              style={{ top: 8, right: 8, width: 7, height: 7, backgroundColor: '#DC2626', borderColor: 'var(--color-surface-2)' }}
            />
          </button>

          <button
            className="flex items-center justify-center rounded-full transition-colors"
            style={{ width: 36, height: 36, border: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-2)', color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-4)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-2)')}
          >
            <User size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}
