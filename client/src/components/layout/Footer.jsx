import { Link } from 'react-router-dom';
import LogoIcon from '../brand/LogoIcon';

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-surface-light dark:bg-surface border-t border-border-hairline-light dark:border-border-hairline">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-8 pb-8 border-b border-border-hairline-light dark:border-border-hairline">
          <div className="sm:col-span-5 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2">
              <LogoIcon size="sm" />
              <span className="font-sans font-semibold text-[15px] tracking-tight text-ink-primary-light dark:text-ink-primary">
                TrustTrade BD
              </span>
            </Link>
            <p className="text-[13.5px]/[1.6] text-ink-secondary-light dark:text-ink-secondary max-w-xs">
              Peer-to-peer marketplace for Bangladesh where every payment stays protected in escrow until delivery is confirmed.
            </p>
          </div>

          <div className="sm:col-span-2 sm:col-start-7 space-y-2.5">
            <p className="text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
              Marketplace
            </p>
            <ul className="space-y-2 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              <li>
                <Link to="/" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  Browse listings
                </Link>
              </li>
              <li>
                <Link to="/?sort=rating" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  Top rated
                </Link>
              </li>
              <li>
                <Link to="/?category=electronics" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  Electronics
                </Link>
              </li>
            </ul>
          </div>

          <div className="sm:col-span-2 space-y-2.5">
            <p className="text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
              Account
            </p>
            <ul className="space-y-2 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              <li>
                <Link to="/orders" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  My orders
                </Link>
              </li>
              <li>
                <Link to="/wallet" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  Wallet
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div className="sm:col-span-2 space-y-2.5">
            <p className="text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
              Protection
            </p>
            <ul className="space-y-2 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              <li>24h inspection window</li>
              <li>Video dispute review</li>
              <li>Tracked courier payouts</li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-ink-tertiary-light dark:text-ink-tertiary">
          <p>© {year} TrustTrade BD</p>
          <p>Escrow-protected peer trading · BDT</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
