import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Box, Layers, ArrowUp, ArrowDown, Activity,
  Combine, ChevronLeft, ChevronRight, Layout
} from 'lucide-react';
import { useSteelStore } from '@/store/steelStore';
import { useEffect } from 'react';

const navGroups = [
  {
    title: 'ANALYSIS',
    items: [
      { name: 'Dashboard',          path: '/',             icon: LayoutDashboard },
      { name: 'Structure Modeler',  path: '/modeler',      icon: Box },
      { name: 'Load Combinations',  path: '/loads',        icon: Layers },
      { name: 'Section Classification', path: '/cross-section', icon: Layout },
    ]
  },
  {
    title: 'DESIGN',
    items: [
      { name: 'Tension Members',  path: '/tension',     icon: ArrowUp },
      { name: 'Compression',      path: '/compression', icon: ArrowDown },
      { name: 'Flexural (Beams)', path: '/flexural',    icon: Activity },
      { name: 'Combined Actions', path: '/combined',    icon: Combine },
    ]
  },
];

export default function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, setActiveModule, steelGrade, theme } = useSteelStore();
  const location = useLocation();

  useEffect(() => {
    const allItems = navGroups.flatMap(g => g.items);
    const activeItem = allItems.find(item => item.path === location.pathname);
    if (activeItem) setActiveModule(activeItem.name);
  }, [location.pathname, setActiveModule]);

  return (
    <aside
      data-theme={theme}
      style={{
        backgroundColor: 'var(--color-surface)',
        width: sidebarCollapsed ? '80px' : '240px',
        transition: 'width 0.3s ease, background-color 0.25s ease',
        borderRight: '1px solid var(--color-border)',
      }}
      className="flex flex-col h-full flex-shrink-0 hidden md:flex overflow-y-auto"
    >
      {/* Sidebar header */}
      <div
        className="flex items-center justify-between px-3 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid var(--color-border-sub)' }}
      >
        {!sidebarCollapsed && (
          <div className="animate-fade-in min-w-0">
            <p
              className="text-[9px] font-black uppercase tracking-widest px-1"
              style={{ color: 'var(--color-text-muted)', opacity: 0.6 }}
            >
              Navigation
            </p>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          className="w-7 h-7 flex-shrink-0 rounded-lg flex items-center justify-center hover:opacity-80 transition-opacity ml-auto"
          style={{
            backgroundColor: 'var(--color-surface-3)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-muted)',
          }}
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-5 space-y-6 overflow-y-auto custom-scrollbar">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            {!sidebarCollapsed && (
              <p
                className="px-3 text-xs font-black uppercase mb-2 select-none"
                style={{
                  color: 'var(--color-text-muted)',
                  letterSpacing: '0.18em',
                  fontSize: '9px',
                  opacity: 0.6,
                }}
              >
                {group.title}
              </p>
            )}
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg mx-1 transition-all duration-150 group relative"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--color-accent)' : 'transparent',
                  color: isActive ? '#fff' : 'var(--color-text)',
                  opacity: isActive ? 1 : 0.8,
                })}
                onMouseEnter={(e) => {
                  const target = e.currentTarget;
                  if (target.getAttribute('aria-current') !== 'page') {
                    target.style.backgroundColor = 'var(--color-accent-bg)';
                  }
                }}
                onMouseLeave={(e) => {
                  const target = e.currentTarget;
                  if (target.getAttribute('aria-current') !== 'page') {
                    target.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <item.icon size={17} className="shrink-0" style={{ opacity: 0.85 }} />
                {!sidebarCollapsed && (
                  <span className="text-sm font-medium whitespace-nowrap">{item.name}</span>
                )}
                {sidebarCollapsed && (
                  <div
                    className="absolute left-full ml-3 px-2.5 py-1.5 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap shadow-xl font-semibold"
                    style={{ backgroundColor: 'var(--color-tooltip-bg)' }}
                  >
                    {item.name}
                  </div>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4" style={{ borderTop: '1px solid var(--color-border-sub)' }}>
        <div className="flex items-center justify-between px-2">
          <span
            className="text-xs font-black uppercase tracking-widest"
            style={{ color: 'var(--color-text-muted)', fontSize: '9px', letterSpacing: '0.18em', opacity: 0.7 }}
          >Grade</span>
          <span
            className="text-xs font-black text-white px-2 py-0.5 rounded"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            {steelGrade}
          </span>
        </div>
        {!sidebarCollapsed && (
          <div className="flex justify-between mt-1.5 px-2">
            <span className="font-bold" style={{ color: 'var(--color-text-muted)', fontSize: '9px', opacity: 0.6 }}>γM0 = 1.0</span>
            <span className="font-bold" style={{ color: 'var(--color-text-muted)', fontSize: '9px', opacity: 0.6 }}>γM1 = 1.0</span>
          </div>
        )}
      </div>
    </aside>
  );
}
