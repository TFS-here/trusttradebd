import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { walletApi } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

const TX_CONFIG = {
  DEPOSIT: { label: 'Deposit', variant: 'brand', sign: '+' },
  WITHDRAWAL: { label: 'Withdrawal', variant: 'hold', sign: '−' },
  ORDER_LOCK: { label: 'Escrow lock', variant: 'seal', sign: '−' },
  ORDER_RELEASE: { label: 'Payment received', variant: 'brand', sign: '+' },
  REFUND: { label: 'Refund', variant: 'shipped', sign: '+' },
  FEE: { label: 'Platform fee', variant: 'neutral', sign: '−' },
};

const FILTER_TABS = [
  { value: '', label: 'All' },
  { value: 'DEPOSIT', label: 'Deposits' },
  { value: 'WITHDRAWAL', label: 'Withdrawals' },
  { value: 'ORDER_LOCK', label: 'Escrow locks' },
  { value: 'ORDER_RELEASE', label: 'Releases' },
  { value: 'REFUND', label: 'Refunds' },
  { value: 'FEE', label: 'Fees' },
];

const WalletModal = ({ mode, availableBalance, onClose, onSuccess }) => {
  const isDeposit = mode === 'deposit';
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onClose]);

  const quickValues = isDeposit
    ? [
        { label: '৳500', value: 500 },
        { label: '৳1,000', value: 1000 },
        { label: '৳2,000', value: 2000 },
        { label: '৳5,000', value: 5000 },
      ]
    : [
        { label: '25%', value: Math.floor(availableBalance * 0.25) },
        { label: '50%', value: Math.floor(availableBalance * 0.5) },
        { label: 'All', value: Math.floor(availableBalance) },
      ].filter((item) => item.value > 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const n = parseFloat(amount);
    if (isDeposit) {
      if (!amount || Number.isNaN(n) || n < 10) {
        setError('Minimum deposit amount is ৳10');
        return;
      }
      if (n > 100_000) {
        setError('Maximum deposit amount is ৳1,00,000');
        return;
      }
      setLoading(true);
      setError('');
      try {
        const { data } = await walletApi.deposit(parseFloat(n.toFixed(2)));
        if (data.data?.GatewayPageURL) {
          window.location.href = data.data.GatewayPageURL;
        } else {
          onSuccess(data.data.wallet, n, 'deposit');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Deposit failed');
        setLoading(false);
      }
    } else {
      if (!amount || Number.isNaN(n) || n <= 0) {
        setError('Enter a valid withdrawal amount');
        return;
      }
      if (n > availableBalance) {
        setError(`Cannot exceed available balance of ৳${availableBalance.toLocaleString('en-BD')}`);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const { data } = await walletApi.withdraw(parseFloat(n.toFixed(2)));
        onSuccess(data.data.wallet, n, 'withdraw');
      } catch (err) {
        setError(err.response?.data?.message || 'Withdrawal failed');
        setLoading(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={() => {
          if (!loading) onClose();
        }}
        className="fixed inset-0 z-0 bg-canvas-light/70 dark:bg-canvas/70"
      />
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[440px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="wallet-modal-title"
              className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary"
            >
              {isDeposit ? 'Deposit funds' : 'Withdraw funds'}
            </h2>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-0.5">
              {isDeposit
                ? 'Top up via SSLCommerz or instant wallet settlement'
                : 'Transfer from your available wallet balance'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
          >
            <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {quickValues.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quickValues.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setAmount(String(q.value));
                  if (error) setError('');
                }}
                className={`px-3 py-1.5 rounded-sm font-mono tabular-nums text-[13px] font-medium border transition-colors duration-150 ${
                  amount === String(q.value)
                    ? 'border-brand-light-500 dark:border-brand-500 text-ink-primary-light dark:text-ink-primary bg-canvas-light dark:bg-surface'
                    : 'border-border-light dark:border-border text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        )}

        <div>
          <label
            htmlFor="wallet-amount-input"
            className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
          >
            Amount (BDT)
          </label>
          <div className="relative">
            <span className="font-mono text-[15px] text-ink-tertiary-light dark:text-ink-tertiary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
              ৳
            </span>
            <input
              id="wallet-amount-input"
              type="number"
              autoFocus
              min={isDeposit ? '10' : '1'}
              max={isDeposit ? '100000' : availableBalance}
              step="any"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError('');
              }}
              placeholder={isDeposit ? '1000' : String(Math.floor(availableBalance))}
              className={`w-full rounded-sm pl-8 pr-3.5 py-3 font-mono tabular-nums text-[15px] bg-surface-light dark:bg-surface border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none ${
                error
                  ? 'border-status-hold-light dark:border-status-hold'
                  : 'border-border-light dark:border-border focus:border-brand-400'
              }`}
            />
          </div>
          {error ? (
            <p className="mt-1.5 text-[13px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
          ) : (
            <p className="mt-1.5 font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {isDeposit
                ? 'Minimum ৳10, maximum ৳1,00,000 per transaction'
                : `Minimum ৳1, maximum ৳${availableBalance.toLocaleString('en-BD')} available`}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading} disabled={!amount}>
            {isDeposit ? 'Deposit funds' : 'Withdraw funds'}
          </Button>
        </div>
      </form>
    </div>
  );
};

const WalletPanel = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const { toast } = useFeedback();

  const [wallet, setWallet] = useState(null);
  const [transactions, setTx] = useState([]);
  const [txPagination, setTxPg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [txLoading, setTxLoad] = useState(false);
  const [modalMode, setModalMode] = useState(''); // '' | 'deposit' | 'withdraw'
  const [txFilter, setTxFilter] = useState('');

  const fetchWallet = useCallback(async () => {
    try {
      const { data } = await walletApi.getBalance();
      setWallet(data.data.wallet);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTx = useCallback(
    async (page = 1) => {
      setTxLoad(true);
      try {
        const { data } = await walletApi.getTransactions({
          page,
          limit: 15,
          ...(txFilter ? { type: txFilter } : {}),
        });
        setTx(data.data.transactions);
        setTxPg(data.data.pagination);
      } finally {
        setTxLoad(false);
      }
    },
    [txFilter]
  );

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  useEffect(() => {
    fetchTx(1);
  }, [fetchTx]);

  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    if (paymentStatus === 'success') {
      toast.success('Wallet deposit completed');
      fetchWallet();
      fetchTx(1);
      refreshUser?.();
      searchParams.delete('payment');
      setSearchParams(searchParams, { replace: true });
    } else if (paymentStatus === 'failed') {
      toast.error('Payment failed or was cancelled');
      searchParams.delete('payment');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, toast, fetchWallet, fetchTx, refreshUser]);

  const handleSuccess = (newWallet, amount, kind) => {
    setWallet(newWallet);
    setModalMode('');
    toast.success(
      kind === 'deposit'
        ? `৳${amount.toLocaleString('en-BD')} added to wallet`
        : `৳${amount.toLocaleString('en-BD')} withdrawn from wallet`
    );
    fetchTx(1);
    refreshUser?.();
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="h-32 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
          <div className="h-32 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        </div>
        <div className="h-64 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      </div>
    );
  }

  const available = wallet?.availableBalance ?? 0;
  const inEscrow = wallet?.escrowBalance ?? 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Wallet
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
            Available funds, active escrow holds, and settlement ledger
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setModalMode('deposit')}>
            Deposit
          </Button>
          <Button
            variant="secondary"
            disabled={available <= 0}
            onClick={() => setModalMode('withdraw')}
          >
            Withdraw
          </Button>
        </div>
      </div>

      {/* Two side-by-side Level 1 stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-2">
          <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
            Available
          </p>
          <p className="font-mono tabular-nums text-[32px] sm:text-[36px]/[1.15] font-semibold tracking-[-0.02em] text-ink-primary-light dark:text-ink-primary">
            ৳{available.toLocaleString('en-BD')}
          </p>
          <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
            Spendable or eligible for withdrawal
          </p>
        </div>

        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-2">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-seal-light dark:bg-seal" />
            <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
              In escrow
            </p>
          </div>
          <p className="font-mono tabular-nums text-[32px] sm:text-[36px]/[1.15] font-semibold tracking-[-0.02em] text-ink-primary-light dark:text-ink-primary">
            ৳{inEscrow.toLocaleString('en-BD')}
          </p>
          <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
            Locked across pending deliveries and disputes
          </p>
        </div>
      </div>

      {/* Transaction ledger (Level 0 table) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            Transaction ledger
          </h2>
        </div>

        {/* Ghost-button filter tabs */}
        <div
          role="tablist"
          aria-label="Filter transactions by type"
          className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-border-hairline-light dark:border-border-hairline"
        >
          {FILTER_TABS.map((tab) => {
            const active = txFilter === tab.value;
            return (
              <Button
                key={tab.value || 'all'}
                role="tab"
                aria-selected={active}
                variant="ghost"
                size="sm"
                onClick={() => setTxFilter(tab.value)}
                className={
                  active
                    ? 'text-ink-primary-light dark:text-ink-primary bg-surface-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline'
                    : ''
                }
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        {/* Level 0 Table */}
        <div className="overflow-x-auto">
          {txLoading ? (
            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="py-4 flex justify-between gap-4">
                  <div className="h-4 w-32 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                  <div className="h-4 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                </div>
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="py-12 text-center border-b border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
              No transactions recorded for this filter
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 pl-4 text-right">Balance after</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
                {transactions.map((tx) => {
                  const cfg = TX_CONFIG[tx.type] || { label: tx.type, variant: 'neutral', sign: '' };
                  const orderId = tx.order?._id || tx.order;
                  const refId = (orderId || tx._id || '').slice(-8).toUpperCase();
                  const isPositive = cfg.sign === '+';

                  return (
                    <tr
                      key={tx._id}
                      className="hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
                    >
                      <td className="py-3.5 pr-4 font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString('en-BD', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge variant={cfg.variant}>{cfg.label}</Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-ink-primary-light dark:text-ink-primary whitespace-nowrap">
                        {orderId ? (
                          <Link
                            to={`/orders/${orderId}`}
                            className="hover:text-brand-light-500 dark:hover:text-brand-400 transition-colors duration-150"
                          >
                            #{refId}
                          </Link>
                        ) : (
                          <span>#{refId}</span>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums text-[14px] font-medium whitespace-nowrap ${
                          isPositive
                            ? 'text-brand-light-500 dark:text-brand-400'
                            : 'text-status-hold-light dark:text-[#D17B84]'
                        }`}
                      >
                        {cfg.sign}৳{tx.amount.toLocaleString('en-BD')}
                      </td>
                      <td className="py-3.5 pl-4 text-right font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary whitespace-nowrap">
                        ৳{tx.balanceAfter.toLocaleString('en-BD')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Simple Previous / Page X of Y / Next pagination */}
        {txPagination && txPagination.pages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={txPagination.page <= 1}
              onClick={() => fetchTx(Math.max(1, txPagination.page - 1))}
            >
              Previous
            </Button>
            <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              Page {txPagination.page} of {txPagination.pages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={txPagination.page >= txPagination.pages}
              onClick={() => fetchTx(Math.min(txPagination.pages, txPagination.page + 1))}
            >
              Next
            </Button>
          </div>
        )}
      </section>

      {/* Level 2 Deposit / Withdraw Modal */}
      {modalMode && (
        <WalletModal
          mode={modalMode}
          availableBalance={available}
          onClose={() => setModalMode('')}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
};

export default WalletPanel;
