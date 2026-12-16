import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import Button from '../../components/ui/Button';

const PaymentStatusPage = () => {
  const location = useLocation();
  const isSuccess = location.pathname.includes('success');

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-8 text-center space-y-5">
        <div
          className={`w-12 h-12 rounded-md mx-auto flex items-center justify-center border ${
            isSuccess
              ? 'border-brand-light-500/40 dark:border-brand-500/40 text-brand-light-500 dark:text-brand-400'
              : 'border-status-hold-light dark:border-status-hold text-status-hold-light dark:text-[#D17B84]'
          }`}
        >
          {isSuccess ? (
            <CheckCircle2 aria-hidden="true" className="w-6 h-6" strokeWidth={1.5} />
          ) : (
            <AlertCircle aria-hidden="true" className="w-6 h-6" strokeWidth={1.5} />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            {isSuccess ? 'Wallet deposit completed' : 'Payment was not completed'}
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
            {isSuccess
              ? 'Your SSLCommerz payment has cleared and the funds are now available in your TrustTrade BD wallet.'
              : 'The payment was cancelled or declined before clearing. No funds were deducted from your account.'}
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          <Button as={Link} to="/wallet" variant="primary" className="w-full">
            {isSuccess ? 'View wallet balance' : 'Return to wallet'}
          </Button>
          <Button as={Link} to="/" variant="ghost" className="w-full">
            Back to marketplace
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PaymentStatusPage;
