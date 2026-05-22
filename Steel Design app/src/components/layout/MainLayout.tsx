import { Outlet, NavLink } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopNav from './TopNav';
import { LayoutDashboard, Box, Layers, FileCheck, FileText } from 'lucide-react';
import { useSteelStore } from '@/store/steelStore';

const mobileTabs = [
  { name: 'Home',    path: '/',        icon: LayoutDashboard },
  { name: 'Loads',   path: '/loads',   icon: Layers },
  { name: 'Members', path: '/tension', icon: Box },
  { name: 'Results', path: '/results', icon: FileCheck },
  { name: 'Export',  path: '/export',  icon: FileText },
];

export default function MainLayout() {
  const { sidebarCollapsed } = useSteelStore();

  return (
    <div
      className="flex flex-col"
      style={{
        height: '100%',
        backgroundColor: 'var(--color-surface)',
        color: 'var(--color-text)',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* TopNav — full width, always at the top, never overlaps sidebar */}
      <TopNav />

      {/* Body: sidebar + content side by side, fills remaining height */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Desktop Sidebar */}
        <Sidebar />

        {/* Main content area */}
        <main
          className="flex-1 overflow-y-auto min-w-0"
          style={{ backgroundColor: 'var(--color-surface)', paddingBottom: '80px' }}
        >
          <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around"
        style={{
          height: '64px',
          backgroundColor: 'var(--color-surface-2)',
          borderTop: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-nav)',
        }}
      >
        {mobileTabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === '/'}
            className="flex flex-col items-center justify-center gap-1 flex-1 h-full relative"
            style={({ isActive }) => ({
              color: isActive ? 'var(--color-accent)' : 'var(--color-text-muted)',
            })}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div
                    className="absolute top-0 rounded-b-full"
                    style={{ width: '32px', height: '3px', backgroundColor: 'var(--color-accent)' }}
                  />
                )}
                <tab.icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  {tab.name}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
