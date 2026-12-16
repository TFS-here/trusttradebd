import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import LogoIcon from '../brand/LogoIcon';
import Button from '../ui/Button';

const NAV = [
  { label: 'Dashboard', to: '/admin/dashboard', Icon: LayoutDashboard },
  { label: 'Users', to: '/admin/users', Icon: Users },
  { label: 'Orders', to: '/admin/orders', Icon: ListOrdered },
  { label: 'Disputes', to: '/admin/disputes', Icon: AlertTriangle },
  { label: 'Simulator', to: '/admin/simulator', Icon: Terminal },
  { label: 'Settings', to: '/admin/settings', Icon: Settings },
];

const getInitialTheme = () => {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.classList.contains('light') ? 'light' : 'dark';
};

const SidebarNav = ({ onNavClick, onSignOut, theme, onToggleTheme }) => (
  <div className="flex flex-col flex-1 min-h-0">
    <nav aria-label="Admin navigation" className="flex-1 py-4 space-y-0.5 overflow-y-auto">
      {NAV.map(({ label, to, Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium border-l-[3px] transition-colors duration-150 ${
              isActive
                ? 'border-brand-light-500 dark:border-brand-500 text-ink-primary-light dark:text-ink-primary'
                : 'border-transparent text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                aria-hidden="true"
                strokeWidth={1.5}
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? 'text-brand-light-500 dark:text-brand-400'
                    : 'text-ink-tertiary-light dark:text-ink-tertiary'
                }`}
              />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>

    <div className="p-3 border-t border-border-hairline-light dark:border-border-hairline space-y-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={onToggleTheme}
        className="w-full justify-start"
      >
        {theme === 'dark' ? (
          <Sun aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
        ) : (
          <Moon aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
        )}
        <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={onSignOut}
        className="w-full justify-start text-status-hold-light dark:text-[#D17B84]"
      >
        <LogOut aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
        <span>Sign out</span>
      </Button>
    </div>
  </div>
);

const AdminLayout = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [drawerOpen]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    if (next === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      localStorage.setItem('tt_theme', next);
    } catch {
      // ignore storage failure
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', next === 'light' ? '#F2F4F1' : '#0D110F');
    }
    setTheme(next);
  };

  const handleSignOut = () => {
    localStorage.removeItem('tt_admin_token');
    setDrawerOpen(false);
    navigate('/admin/login', { replace: true });
  };

  const currentPage = NAV.find((n) => location.pathname.startsWith(n.to))?.label || 'Admin';

  return (
    <div className="min-h-screen flex bg-canvas-light dark:bg-canvas text-ink-primary-light dark:text-ink-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-surface-light dark:bg-surface border-r border-border-hairline-light dark:border-border-hairline">
        <div className="h-14 px-4 border-b border-border-hairline-light dark:border-border-hairline flex items-center gap-2.5">
          <LogoIcon size="sm" />
          <span className="font-semibold text-[15px] tracking-tight text-ink-primary-light dark:text-ink-primary">
            TrustTrade BD
          </span>
          <span className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary ml-auto">
            Admin
          </span>
        </div>

        <SidebarNav
          onNavClick={() => {}}
          onSignOut={handleSignOut}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-30 h-14 px-4 flex items-center justify-between bg-surface-light dark:bg-surface border-b border-border-hairline-light dark:border-border-hairline">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open admin navigation"
          aria-expanded={drawerOpen}
          className="p-2 -ml-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary"
        >
          <Menu aria-hidden="true" className="w-5 h-5" strokeWidth={1.5} />
        </button>

        <div className="flex items-center gap-2">
          <LogoIcon size="sm" />
          <span className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
            {currentPage}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 -mr-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary"
        >
          {theme === 'dark' ? (
            <Sun aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
          ) : (
            <Moon aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
          )}
        </button>
      </header>

      {/* Mobile Drawer — Level 2 */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Admin menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed left-0 top-0 bottom-0 w-72 max-w-[85vw] flex flex-col bg-surface-light dark:bg-surface-raised border-r border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay"
            >
              <div className="h-14 px-4 border-b border-border-hairline-light dark:border-border-hairline flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <LogoIcon size="sm" />
                  <span className="text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary">
                    TrustTrade BD
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close admin navigation"
                  className="p-1.5 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary"
                >
                  <X aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </button>
              </div>
              <SidebarNav
                onNavClick={() => setDrawerOpen(false)}
                onSignOut={handleSignOut}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 min-h-screen overflow-auto pt-14 md:pt-0">
        {children || <Outlet />}
      </main>
    </div>
  );
};

export default AdminLayout;
