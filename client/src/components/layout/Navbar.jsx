import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Moon, Search, ShoppingCart, Sun, Wallet, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getSafeImageSrc } from '../../utils/safeUrl';
import LogoIcon from '../brand/LogoIcon';
import CartDrawer from '../cart/CartDrawer';
import Button from '../ui/Button';

const ROLE_LABELS = {
  buyer: 'Buyer',
  seller: 'Seller',
  admin: 'Admin',
};

const USER_MENU_LINKS = {
  buyer: [
    { label: 'My orders', to: '/orders' },
    { label: 'Wallet', to: '/wallet' },
    { label: 'Profile', to: '/profile' },
  ],
  seller: [
    { label: 'Dashboard', to: '/seller/dashboard' },
    { label: 'Products', to: '/seller/products' },
    { label: 'Orders', to: '/seller/orders' },
    { label: 'Reviews & Q&A', to: '/seller/reviews' },
    { label: 'Wallet', to: '/wallet' },
    { label: 'Profile', to: '/profile' },
  ],
  admin: [{ label: 'Admin dashboard', to: '/admin/dashboard' }],
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const UserAvatar = ({ user }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const safeAvatar = getSafeImageSrc(user?.avatar, null);

  if (safeAvatar && !imgFailed) {
    return (
      <img
        src={safeAvatar}
        alt={user.name || 'User avatar'}
        onError={() => setImgFailed(true)}
        className="w-8 h-8 rounded-md object-cover border border-border-light dark:border-border shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-8 h-8 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary text-[12px] font-semibold flex items-center justify-center shrink-0"
    >
      {getInitials(user?.name)}
    </span>
  );
};

const NavItem = ({ to, end, children }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      `relative h-14 inline-flex items-center text-[14px] font-medium transition-colors duration-150 ${
        isActive
          ? 'text-ink-primary-light dark:text-ink-primary'
          : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
      }`
    }
  >
    {({ isActive }) => (
      <>
        <span>{children}</span>
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-light-500 dark:bg-brand-500"
          />
        )}
      </>
    )}
  </NavLink>
);

const UserMenu = ({ user, onLogout }) => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const menuRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const items = USER_MENU_LINKS[user.role] || [];
  const available = user.wallet?.availableBalance ?? user.wallet?.balance ?? 0;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 px-1.5 py-1 rounded-md border border-transparent hover:bg-canvas-light dark:hover:bg-surface-raised hover:border-border-hairline-light dark:hover:border-border-hairline transition-colors duration-150"
      >
        <UserAvatar user={user} />
        <div className="hidden sm:block text-left">
          <p className="text-[13px]/[1.2] font-semibold text-ink-primary-light dark:text-ink-primary">
            {user.name}
          </p>
          <p className="text-[12px]/[1.2] text-ink-secondary-light dark:text-ink-secondary mt-0.5">
            {ROLE_LABELS[user.role] || 'Account'}
          </p>
        </div>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.5}
          className={`w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-60 z-40 rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-border-hairline-light dark:border-border-hairline">
            <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
              {user.name}
            </p>
            <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary truncate mt-0.5">
              {user.email}
            </p>
            {user.wallet && user.role !== 'admin' && (
              <div className="mt-2 flex items-center justify-between text-[12px]">
                <span className="text-ink-secondary-light dark:text-ink-secondary">Available</span>
                <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                  ৳{available.toLocaleString('en-BD')}
                </span>
              </div>
            )}
          </div>

          <div className="py-1">
            {items.map((item) => (
              <Link
                key={item.to}
                role="menuitem"
                to={item.to}
                onClick={() => setOpen(false)}
                className="block px-4 py-2 text-[14px] text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface transition-colors duration-150"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="border-t border-border-hairline-light dark:border-border-hairline py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full text-left flex items-center gap-2 px-4 py-2 text-[14px] text-status-hold-light dark:text-[#D17B84] hover:bg-canvas-light dark:hover:bg-surface transition-colors duration-150"
            >
              <LogOut aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const getInitialTheme = () => {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
};

const Navbar = () => {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);
  const [navSearch, setNavSearch] = useState('');

  useEffect(() => {
    if (location.pathname === '/') {
      const q = new URLSearchParams(location.search).get('search') || '';
      setNavSearch(q);
    }
  }, [location.pathname, location.search]);

  const handleNavSearch = (e) => {
    e.preventDefault();
    const trimmed = navSearch.trim();
    if (trimmed) {
      navigate(`/?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/');
    }
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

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
      metaTheme.setAttribute('content', next === 'light' ? '#F6F7F5' : '#0D110F');
    }
    setTheme(next);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const hasAdminToken = Boolean(localStorage.getItem('tt_admin_token'));

  const navLinks =
    user?.role === 'seller'
      ? [
          { label: 'Dashboard', to: '/seller/dashboard' },
          { label: 'Browse', to: '/', end: true },
          { label: 'Products', to: '/seller/products' },
          { label: 'Orders', to: '/seller/orders' },
        ]
      : user?.role === 'admin'
      ? [{ label: 'Dashboard', to: '/admin/dashboard' }]
      : [
          { label: 'Browse', to: '/', end: true },
          { label: 'My orders', to: '/orders' },
        ];

  const availableBalance = user?.wallet?.availableBalance ?? 0;

  return (
    <>
      <header className="sticky top-0 z-30 bg-surface-light dark:bg-surface border-b border-border-hairline-light dark:border-border-hairline">
        <nav
          aria-label="Primary"
          className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4"
        >
          {/* Left: Brand mark */}
          <Link to="/" className="flex items-center gap-2 min-w-0 shrink-0">
            <LogoIcon size="md" />
            <span className="font-sans font-semibold text-[15px] sm:text-[16px] tracking-tight text-ink-primary-light dark:text-ink-primary truncate">
              TrustTrade BD
            </span>
          </Link>

          {/* Center: Standard marketplace search (desktop) */}
          <form
            onSubmit={handleNavSearch}
            role="search"
            className="hidden md:flex flex-1 max-w-md mx-2 lg:mx-6 relative"
          >
            <Search
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="w-full h-9 rounded-md pl-9 pr-3 text-[13.5px] bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:bg-surface-light dark:focus:bg-surface focus:border-brand-light-500 dark:focus:border-brand-400 transition-colors duration-150"
            />
          </form>

          {/* Right cluster: links, wallet chip, cart, theme, user menu (desktop), drawer toggle (mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
            {user && (
              <div className="hidden md:flex items-center gap-6 mr-1">
                {navLinks.map((link) => (
                  <NavItem key={link.to} to={link.to} end={link.end}>
                    {link.label}
                  </NavItem>
                ))}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Wallet quick-balance chip — always visible */}
                {user.role !== 'admin' && (
                  <Link
                    to="/wallet"
                    aria-label={`Wallet balance ৳${availableBalance.toLocaleString('en-BD')}`}
                    className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-sm font-mono tabular-nums text-[12px] sm:text-[13px] font-medium bg-seal-light/[0.12] dark:bg-seal/[0.12] border border-seal-light/25 dark:border-seal/25 text-ink-primary-light dark:text-ink-primary hover:border-seal-light/50 dark:hover:border-seal/50 transition-colors duration-150"
                  >
                    <Wallet
                      aria-hidden="true"
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-seal-light dark:text-seal shrink-0"
                      strokeWidth={1.5}
                    />
                    <span>৳{availableBalance.toLocaleString('en-BD')}</span>
                  </Link>
                )}

                {/* Cart button — always visible for buyers */}
                {user.role === 'buyer' && (
                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    aria-label={totalItems > 0 ? `Open cart (${totalItems} items)` : 'Open cart'}
                    className="relative p-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150"
                  >
                    <ShoppingCart aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    {totalItems > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-sm bg-brand-light-500 dark:bg-brand-500 text-ink-primary font-mono tabular-nums text-[11px] font-semibold flex items-center justify-center">
                        {totalItems > 9 ? '9+' : totalItems}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="p-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150"
                >
                  {theme === 'dark' ? (
                    <Sun aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  ) : (
                    <Moon aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  )}
                </button>

                <div className="hidden md:block">
                  <UserMenu user={user} onLogout={handleLogout} />
                </div>

                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  aria-expanded={mobileOpen}
                  className="md:hidden p-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150"
                >
                  <Menu aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="p-2 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150"
                >
                  {theme === 'dark' ? (
                    <Sun aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  ) : (
                    <Moon aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  )}
                </button>

                {hasAdminToken && (
                  <Link
                    to="/admin/dashboard"
                    className="hidden sm:inline-flex text-[14px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary px-2 py-1.5 transition-colors duration-150"
                  >
                    Admin panel
                  </Link>
                )}

                <Link
                  to="/login"
                  className="text-[13px] sm:text-[14px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary px-2 sm:px-2.5 py-1.5 transition-colors duration-150 whitespace-nowrap"
                >
                  Sign in
                </Link>

                <Button as={Link} to="/register" variant="primary" size="sm" className="whitespace-nowrap">
                  Get started
                </Button>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile navigation drawer — Level 2 surface */}
      {mobileOpen && user && (
        <div
          className="md:hidden fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-0 bg-canvas-light/70 dark:bg-canvas/70"
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 h-full w-72 max-w-[85vw] bg-surface-light dark:bg-surface-raised border-l border-border-light dark:border-border rounded-l-lg shadow-overlay-light dark:shadow-overlay flex flex-col"
          >
            <div className="flex items-center justify-between px-4 h-14 border-b border-border-hairline-light dark:border-border-hairline shrink-0">
              <span className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                Menu
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileOpen(false);
                }}
                aria-label="Close navigation menu"
                className="relative z-20 inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface transition-colors duration-150 cursor-pointer"
              >
                <X aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-border-hairline-light dark:border-border-hairline flex items-center gap-3 shrink-0">
              <UserAvatar user={user} />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
                  {user.name}
                </p>
                <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary truncate">
                  {ROLE_LABELS[user.role] || 'Account'} · {user.email}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-3">
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center px-5 py-2.5 text-[14px] font-medium border-l-[3px] transition-colors duration-150 ${
                      isActive
                        ? 'border-brand-light-500 dark:border-brand-500 text-ink-primary-light dark:text-ink-primary bg-canvas-light/60 dark:bg-surface/60'
                        : 'border-transparent text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}

              <div className="mt-3 pt-3 border-t border-border-hairline-light dark:border-border-hairline">
                {(USER_MENU_LINKS[user.role] || [])
                  .filter((item) => !navLinks.some((nav) => nav.to === item.to))
                  .map((item) => (
                    <Link
                      key={`mob-${item.to}`}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="block px-5 py-2.5 text-[14px] text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
                    >
                      {item.label}
                    </Link>
                  ))}
              </div>
            </div>

            <div className="p-4 border-t border-border-hairline-light dark:border-border-hairline shrink-0">
              <Button
                variant="ghost"
                className="w-full justify-start text-status-hold-light dark:text-[#D17B84]"
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
              >
                <LogOut aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
                <span>Sign out</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
};

export default Navbar;
