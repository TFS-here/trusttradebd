import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ExternalLink, FileText, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import { getSafeExternalUrl } from '../../utils/safeUrl';
import Badge, { EscrowStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const DISPUTE_STATUS_META = {
  Pending: { label: 'Pending review', variant: 'seal' },
  Buyer_Won: { label: 'Buyer favored', variant: 'released' },
  Seller_Won: { label: 'Seller favored', variant: 'shipped' },
  Closed: { label: 'Closed', variant: 'neutral' },
};

const FILTER_TABS = [
  { value: 'ALL', label: 'All cases' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Buyer_Won', label: 'Buyer favored' },
  { value: 'Seller_Won', label: 'Seller favored' },
];

const formatDate = (iso, withTime = false) => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-BD', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  });
};

const AdminDisputes = () => {
  const { toast, confirm } = useFeedback();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [forms, setForms] = useState({});
  const [resolvingId, setResolvingId] = useState(null);
  const detailRef = useRef(null);

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await adminApi.getDisputes();
      const list = data.data || [];
      setDisputes(list);
      setSelectedId((prev) => {
        if (prev && list.some((d) => d._id === prev)) return prev;
        const firstPending = list.find((d) => d.status === 'Pending');
        return (firstPending || list[0])?._id || null;
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load disputes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  const counts = useMemo(() => {
    const c = { ALL: disputes.length, Pending: 0, Buyer_Won: 0, Seller_Won: 0 };
    disputes.forEach((d) => {
      if (c[d.status] !== undefined) c[d.status] += 1;
    });
    return c;
  }, [disputes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return disputes.filter((d) => {
      if (tab !== 'ALL' && d.status !== tab) return false;
      if (!q) return true;
      const disputeCode = d._id.slice(-8).toLowerCase();
      const orderCode = d.order?._id?.slice(-8).toLowerCase() || '';
      const buyerName = (d.buyer?.name || '').toLowerCase();
      const sellerName = (d.seller?.sellerProfile?.shopName || d.seller?.name || '').toLowerCase();
      return (
        disputeCode.includes(q) ||
        orderCode.includes(q) ||
        buyerName.includes(q) ||
        sellerName.includes(q)
      );
    });
  }, [disputes, tab, search]);

  const selectedDispute =
    filtered.find((d) => d._id === selectedId) || filtered[0] || null;

  const getFormState = (disputeId) =>
    forms[disputeId] || { adminNotes: '', deliveryFeePenalty: 100 };

  const updateFormState = (disputeId, patch) => {
    setForms((prev) => ({
      ...prev,
      [disputeId]: { ...getFormState(disputeId), ...patch },
    }));
  };

  const handleSelectCase = (id) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleResolveBuyerFavor = async (dispute) => {
    const formState = getFormState(dispute._id);
    if (!formState.adminNotes.trim()) {
      toast.error('Enter admin ruling notes before resolving');
      return;
    }
    const penalty = Math.max(0, Number(formState.deliveryFeePenalty) || 0);
    const total = dispute.order?.totalAmount;
    const ok = await confirm({
      title: "Rule in buyer's favor",
      message: `${
        total !== undefined ? `৳${total.toLocaleString('en-BD')}` : 'Escrow funds'
      } will be refunded to the buyer and ৳${penalty.toLocaleString('en-BD')} deducted from the seller as delivery penalty.`,
      confirmLabel: 'Issue buyer refund',
      danger: true,
    });
    if (!ok) return;

    setResolvingId(dispute._id);
    try {
      await adminApi.resolveDisputeBuyerFavor(dispute._id, {
        adminNotes: formState.adminNotes.trim(),
        deliveryFeePenalty: penalty,
      });
      toast.success("Resolved in buyer's favor — refund issued and penalty recorded");
      await fetchDisputes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resolve dispute');
    } finally {
      setResolvingId(null);
    }
  };

  const handleResolveSellerFavor = async (dispute) => {
    const formState = getFormState(dispute._id);
    if (!formState.adminNotes.trim()) {
      toast.error('Enter admin ruling notes before resolving');
      return;
    }
    const total = dispute.order?.totalAmount;
    const ok = await confirm({
      title: "Rule in seller's favor",
      message: `${
        total !== undefined ? `৳${total.toLocaleString('en-BD')}` : 'Escrow funds'
      } will be released to the seller's wallet (minus platform fee).`,
      confirmLabel: 'Release funds to seller',
    });
    if (!ok) return;

    setResolvingId(dispute._id);
    try {
      await adminApi.resolveDisputeSellerFavor(dispute._id, {
        adminNotes: formState.adminNotes.trim(),
      });
      toast.success("Resolved in seller's favor — escrow funds released");
      await fetchDisputes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resolve dispute');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              Disputes
            </h1>
            {counts.Pending > 0 && <Badge variant="seal">{counts.Pending} pending</Badge>}
          </div>
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            Review unboxing video evidence and issue binding escrow rulings
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={fetchDisputes} loading={loading}>
          {!loading && <RefreshCw aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />}
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filter tabs + search bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border-hairline-light dark:border-border-hairline">
        <div
          role="tablist"
          aria-label="Filter disputes by status"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {FILTER_TABS.map((t) => {
            const active = tab === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.value)}
                className={`relative shrink-0 py-3 text-[14px] font-medium transition-colors duration-150 ${
                  active
                    ? 'text-ink-primary-light dark:text-ink-primary'
                    : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
                }`}
              >
                <span>
                  {t.label}{' '}
                  <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                    ({counts[t.value] ?? 0})
                  </span>
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-light-500 dark:bg-brand-500"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64 pb-2 md:pb-1">
          <Search
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute left-3 top-2.5 pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, buyer, seller"
            aria-label="Search disputes"
            className="w-full h-9 rounded-sm pl-9 pr-3 text-[13px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-status-hold-light dark:border-status-hold rounded-md px-4 py-3 text-[13px] text-status-hold-light dark:text-[#D17B84] bg-surface-light dark:bg-surface"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-80 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
          <div className="lg:col-span-7 h-96 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-3">
          <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
            <ShieldCheck
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-5 h-5 text-brand-light-500 dark:text-brand-400"
            />
          </div>
          <div>
            <p className="text-[15px] font-medium text-ink-primary-light dark:text-ink-primary">
              {disputes.length === 0 ? 'No active or historical disputes' : 'No disputes match this filter'}
            </p>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
              {disputes.length === 0
                ? 'Buyer dispute filings will appear here with unboxing video evidence'
                : 'Switch filter tabs or clear your search query'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Clean Case Queue */}
          <div className="lg:col-span-5 bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-border-hairline-light dark:border-border-hairline flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                Case queue
              </span>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {filtered.length}
              </span>
            </div>

            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline max-h-[620px] overflow-y-auto">
              {filtered.map((d) => {
                const meta = DISPUTE_STATUS_META[d.status] || DISPUTE_STATUS_META.Closed;
                const isSelected = selectedDispute?._id === d._id;
                const sellerLabel = d.seller?.sellerProfile?.shopName || d.seller?.name || 'Seller';

                return (
                  <button
                    key={d._id}
                    type="button"
                    onClick={() => handleSelectCase(d._id)}
                    className={`w-full text-left px-4 py-3.5 border-l-[3px] transition-colors duration-150 ${
                      isSelected
                        ? 'border-l-brand-light-500 dark:border-l-brand-500 bg-canvas-light/80 dark:bg-surface-raised'
                        : 'border-l-transparent hover:bg-canvas-light/40 dark:hover:bg-surface-raised/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                          #{d._id.slice(-8).toUpperCase()}
                        </span>
                        <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                          Order #{d.order?._id?.slice(-6).toUpperCase() || '—'}
                        </span>
                      </div>
                      {d.order?.totalAmount !== undefined && (
                        <span className="font-mono tabular-nums text-[13px] font-medium text-ink-primary-light dark:text-ink-primary shrink-0">
                          ৳{Number(d.order.totalAmount).toLocaleString('en-BD')}
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate mt-1">
                      {d.buyer?.name || 'Buyer'} → {sellerLabel}
                    </p>

                    <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary truncate mt-0.5">
                      {d.reason}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span className="font-mono tabular-nums text-[11px] text-ink-tertiary-light dark:text-ink-tertiary">
                        {formatDate(d.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Pane: Focused Case Adjudication Workbench */}
          {selectedDispute && (() => {
            const d = selectedDispute;
            const meta = DISPUTE_STATUS_META[d.status] || DISPUTE_STATUS_META.Closed;
            const formState = getFormState(d._id);
            const isPending = d.status === 'Pending';
            const isBusy = resolvingId === d._id;
            const totalAmount = d.order?.totalAmount;
            const penalty = Math.max(0, Number(formState.deliveryFeePenalty) || 0);
            const safeVideoUrl = getSafeExternalUrl(d.unboxingVideoUrl);
            const safeReportUrl = getSafeExternalUrl(d.adminReportPdfUrl);

            return (
              <article
                ref={detailRef}
                className="lg:col-span-7 bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 sm:p-6 space-y-5"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-border-hairline-light dark:border-border-hairline">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="font-mono tabular-nums text-[18px] font-semibold text-ink-primary-light dark:text-ink-primary">
                        Dispute #{d._id.slice(-8).toUpperCase()}
                      </h2>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      {d.order?.escrowStatus && <EscrowStatusBadge status={d.order.escrowStatus} />}
                    </div>
                    <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                      Order #{d.order?._id?.slice(-8).toUpperCase() || '—'} · Filed {formatDate(d.createdAt, true)}
                    </p>
                  </div>

                  {totalAmount !== undefined && (
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">Escrow value</p>
                      <p className="font-mono tabular-nums text-[18px] font-semibold text-brand-light-500 dark:text-brand-400">
                        ৳{Number(totalAmount).toLocaleString('en-BD')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Buyer & Seller strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline rounded-sm p-3.5">
                    <p className="text-[12px] font-medium text-ink-tertiary-light dark:text-ink-tertiary">Buyer</p>
                    <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary mt-0.5 truncate">
                      {d.buyer?.name || '—'}
                    </p>
                    <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary truncate">
                      {d.buyer?.email || '—'}
                    </p>
                  </div>

                  <div className="bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline rounded-sm p-3.5">
                    <p className="text-[12px] font-medium text-ink-tertiary-light dark:text-ink-tertiary">Seller</p>
                    <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary mt-0.5 truncate">
                      {d.seller?.sellerProfile?.shopName || d.seller?.name || '—'}
                    </p>
                    <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary truncate">
                      {d.seller?.email || '—'}
                    </p>
                  </div>
                </div>

                {/* Claim reason */}
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                    Buyer claim
                  </p>
                  <div className="border-l-2 border-status-hold-light dark:border-status-hold bg-canvas-light/70 dark:bg-surface-raised px-4 py-3 rounded-r-sm">
                    <p className="text-[14px]/[1.6] text-ink-primary-light dark:text-ink-primary whitespace-pre-line">
                      {d.reason}
                    </p>
                  </div>
                </div>

                {/* Single focused unboxing evidence player & links */}
                {(safeVideoUrl || safeReportUrl) && (
                  <div className="space-y-2.5">
                    <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                      Unboxing evidence
                    </p>
                    {safeVideoUrl && (
                      <video
                        key={d._id}
                        src={safeVideoUrl}
                        controls
                        preload="metadata"
                        className="w-full rounded-sm border border-border-light dark:border-border bg-canvas max-h-80 object-contain"
                      />
                    )}
                    <div className="flex items-center gap-4 flex-wrap">
                      {safeVideoUrl && (
                        <a
                          href={safeVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-light-500 dark:text-brand-400 hover:underline"
                        >
                          <ExternalLink aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Open video in new tab</span>
                        </a>
                      )}
                      {safeReportUrl && (
                        <a
                          href={safeReportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:underline"
                        >
                          <FileText aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Admin report PDF</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Ruling section */}
                {isPending ? (
                  <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                      <div className="sm:col-span-8">
                        <label
                          htmlFor={`notes-${d._id}`}
                          className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
                        >
                          Admin ruling notes
                        </label>
                        <textarea
                          id={`notes-${d._id}`}
                          rows={3}
                          value={formState.adminNotes}
                          onChange={(e) => updateFormState(d._id, { adminNotes: e.target.value })}
                          placeholder="Document findings from the unboxing video"
                          className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor={`penalty-${d._id}`}
                          className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
                        >
                          Delivery penalty (BDT)
                        </label>
                        <input
                          id={`penalty-${d._id}`}
                          type="number"
                          min="0"
                          value={formState.deliveryFeePenalty}
                          onChange={(e) =>
                            updateFormState(d._id, {
                              deliveryFeePenalty: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-sm px-3.5 py-2.5 font-mono tabular-nums text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-400"
                        />
                        <p className="mt-1.5 text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                          Deducted from seller if buyer wins
                        </p>
                      </div>
                    </div>

                    {totalAmount !== undefined && (
                      <div className="bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline rounded-sm px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                        <span>
                          Buyer wins: refund{' '}
                          <strong className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary">
                            ৳{Number(totalAmount).toLocaleString('en-BD')}
                          </strong>{' '}
                          · seller penalty{' '}
                          <strong className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary">
                            ৳{penalty.toLocaleString('en-BD')}
                          </strong>
                        </span>
                        <span>
                          Seller wins: release{' '}
                          <strong className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary">
                            ৳{Number(totalAmount).toLocaleString('en-BD')}
                          </strong>
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                      <Button
                        variant="secondary"
                        disabled={isBusy || !formState.adminNotes.trim()}
                        loading={isBusy}
                        onClick={() => handleResolveSellerFavor(d)}
                      >
                        Rule in seller&apos;s favor
                      </Button>
                      <Button
                        variant="danger"
                        disabled={isBusy || !formState.adminNotes.trim()}
                        loading={isBusy}
                        onClick={() => handleResolveBuyerFavor(d)}
                      >
                        Rule in buyer&apos;s favor
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                        Resolution summary
                      </p>
                      {d.resolvedAt && (
                        <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                          Resolved {formatDate(d.resolvedAt, true)}
                        </span>
                      )}
                    </div>
                    <div className="bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline rounded-sm px-4 py-3">
                      <p className="text-[14px]/[1.6] text-ink-primary-light dark:text-ink-primary">
                        {d.adminNotes || 'No ruling note recorded.'}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })()}
        </div>
      )}
    </div>
  );
};

export default AdminDisputes;
