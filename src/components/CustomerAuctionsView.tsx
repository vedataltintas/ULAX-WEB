import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  Gavel,
  Loader2,
  MapPin,
  Plus,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDurationMin, formatKm, formatTRY } from '../lib/pricing';
import {
  acceptCourierBidWithTransaction,
  cancelOrder,
  subscribeCustomerOrders,
  subscribeOrderBids,
} from '../services/firestoreService';
import {
  getPackageLabels,
  getStatusMeta,
  getVehicleLabels,
  OrderBid,
  OrderRecord,
} from '../types/logistics';

interface CustomerAuctionsViewProps {
  initialSelectedOrderId?: string | null;
  onNewOrderClick: () => void;
  onBidAccepted: (orderId: string) => void;
}

export const CustomerAuctionsView: React.FC<CustomerAuctionsViewProps> = ({
  initialSelectedOrderId,
  onNewOrderClick,
  onBidAccepted,
}) => {
  const { lang, t } = useLanguage();
  const { effectiveUid, authReady } = useAuth();

  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);
  const statusMeta = getStatusMeta(lang);

  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'closed'>('active');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialSelectedOrderId ?? null
  );
  const [bids, setBids] = useState<OrderBid[]>([]);
  const [bidsLoading, setBidsLoading] = useState(false);

  const [approvingCourierId, setApprovingCourierId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!authReady || !effectiveUid) return;
    setLoading(true);
    const unsub = subscribeCustomerOrders(effectiveUid, (orders) => {
      setAllOrders(orders);
      setLoading(false);
    });
    return unsub;
  }, [authReady, effectiveUid]);

  const activeAuctions = useMemo(
    () => allOrders.filter((o) => o.status === 'bidding'),
    [allOrders]
  );

  const closedAuctions = useMemo(
    () => allOrders.filter((o) => o.pricingMode === 'bidding' && o.status !== 'bidding'),
    [allOrders]
  );

  const visibleAuctions = tab === 'active' ? activeAuctions : closedAuctions;

  // Sync selection when orders load or tab switches
  useEffect(() => {
    if (initialSelectedOrderId) {
      const target = allOrders.find((o) => o.orderId === initialSelectedOrderId);
      if (target) {
        if (target.status === 'bidding') {
          setTab('active');
        } else if (target.pricingMode === 'bidding') {
          setTab('closed');
        }
        setSelectedOrderId(target.orderId);
        return;
      }
    }
    setSelectedOrderId((prev) => {
      if (prev && visibleAuctions.some((o) => o.orderId === prev)) return prev;
      return visibleAuctions[0]?.orderId ?? null;
    });
  }, [allOrders, visibleAuctions, initialSelectedOrderId]);

  const selectedAuction =
    visibleAuctions.find((o) => o.orderId === selectedOrderId) ?? visibleAuctions[0] ?? null;

  // Subscribe live to bids for the selected auction
  useEffect(() => {
    if (!selectedAuction) {
      setBids([]);
      return;
    }
    setBidsLoading(true);
    const unsub = subscribeOrderBids(selectedAuction.orderId, (list) => {
      setBids(list);
      setBidsLoading(false);
    });
    return unsub;
  }, [selectedAuction?.orderId]);

  const handleApproveBid = async (orderId: string, courierId: string) => {
    setApprovingCourierId(courierId);
    setFeedback(null);
    try {
      await acceptCourierBidWithTransaction(orderId, courierId);
      setFeedback({ type: 'success', text: t.bidApprovedSuccess });
      window.setTimeout(() => {
        onBidAccepted(orderId);
      }, 650);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t.bidApproveError,
      });
    } finally {
      setApprovingCourierId(null);
    }
  };

  const handleCancelAuction = async (orderId: string) => {
    setCancelling(true);
    setFeedback(null);
    try {
      await cancelOrder(orderId);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t.cancelOrderError,
      });
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px] text-sm text-slate-500 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
        {t.loadingShipments}
      </div>
    );
  }

  if (activeAuctions.length === 0 && closedAuctions.length === 0) {
    return (
      <div className="p-6 lg:p-10 max-w-xl mx-auto mt-8 bg-white border border-slate-200 rounded-xl text-center space-y-4">
        <Gavel className="w-8 h-8 text-blue-700 mx-auto" />
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">{t.noCustomerAuctionsTitle}</h2>
          <p className="text-sm text-slate-500 leading-relaxed">{t.noCustomerAuctionsDesc}</p>
        </div>
        <button
          type="button"
          onClick={onNewOrderClick}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {t.createNewAuctionBtn}
        </button>
      </div>
    );
  }

  const suggestedPrice = selectedAuction
    ? selectedAuction.suggestedPrice ?? selectedAuction.price
    : 0;

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">
            {t.customerAuctionsHeading}
          </h1>
          <p className="text-sm text-slate-500">{t.customerAuctionsSub}</p>
        </div>
        <button
          type="button"
          onClick={onNewOrderClick}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {t.createNewAuctionBtn}
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-4 py-3 text-sm border flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Segmented Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
            tab === 'active'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
          }`}
        >
          {t.activeAuctionsTab} ({activeAuctions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('closed')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
            tab === 'closed'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
          }`}
        >
          {t.completedAuctionsTab} ({closedAuctions.length})
        </button>
      </div>

      {/* Main Master-Detail Grid */}
      {visibleAuctions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          {t.noCustomerAuctionsTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Auction Selector List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
            {visibleAuctions.map((auction) => {
              const isSelected = selectedAuction?.orderId === auction.orderId;
              const bidCount = auction.bidCount ?? (auction.bidderIds?.length ?? 0);
              const lowest = auction.lowestBidAmount;
              const isMoto = auction.requiredVehicle === 'moto';
              return (
                <button
                  key={auction.orderId}
                  type="button"
                  onClick={() => setSelectedOrderId(auction.orderId)}
                  className={`w-full text-left p-4 transition-colors space-y-2 ${
                    isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-500">
                      #{auction.orderId.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className={`text-xs font-semibold ${statusMeta[auction.status].colorClass}`}
                    >
                      {statusMeta[auction.status].label}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {auction.pickup.address}
                  </div>
                  <div className="text-xs text-slate-500 line-clamp-1">
                    → {auction.dropoff.address}
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      {isMoto ? (
                        <Bike className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <Truck className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      {vehicleLabels[auction.requiredVehicle]} ·{' '}
                      <span className="font-mono tabular-nums">{bidCount}/3</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {auction.status === 'bidding'
                        ? lowest != null
                          ? formatTRY(lowest, lang)
                          : formatTRY(auction.suggestedPrice ?? auction.price, lang)
                        : formatTRY(auction.finalPrice ?? auction.price, lang)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Bid Comparison & Approval Panel */}
          {selectedAuction && (
            <div className="lg:col-span-7 space-y-5">
              {/* Auction Route & Reference Summary */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500">
                        #{selectedAuction.orderId.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-700">
                        {packageLabels[selectedAuction.packageType].title} (
                        {vehicleLabels[selectedAuction.requiredVehicle]})
                      </span>
                    </div>
                    <div
                      className={`text-sm font-bold ${statusMeta[selectedAuction.status].colorClass}`}
                    >
                      {statusMeta[selectedAuction.status].label}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">
                      {selectedAuction.status === 'bidding'
                        ? t.suggestedStartPrice
                        : t.agreedBidPriceLabel}
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                      {selectedAuction.status === 'bidding'
                        ? formatTRY(suggestedPrice, lang)
                        : formatTRY(selectedAuction.finalPrice ?? selectedAuction.price, lang)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">{t.pickupAddressLabel}</span>
                    <span className="font-medium text-slate-900">
                      {selectedAuction.pickup.address}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{t.dropoffAddressLabel}</span>
                    <span className="font-medium text-slate-900">
                      {selectedAuction.dropoff.address}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <span className="font-mono tabular-nums">
                    {formatKm(selectedAuction.distanceKm, lang)} ·{' '}
                    {formatDurationMin(selectedAuction.durationMin, lang)}
                  </span>
                  {selectedAuction.maxBudget != null && (
                    <span className="font-mono tabular-nums text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
                      {t.maxBudgetTag}: {formatTRY(selectedAuction.maxBudget, lang)}
                    </span>
                  )}
                </div>

                {selectedAuction.biddingNote && (
                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                    <span className="font-semibold text-slate-900">{t.noteShort}</span>{' '}
                    {selectedAuction.biddingNote}
                  </div>
                )}

                {selectedAuction.status === 'bidding' ? (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={() => void handleCancelAuction(selectedAuction.orderId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancelling ? t.cancellingOrder : t.cancelAuctionBtn}
                    </button>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {selectedAuction.courierName && (
                      <div className="text-xs text-slate-700">
                        <span className="text-slate-500">{t.assignedCourierLabel}:</span>{' '}
                        <span className="font-semibold text-slate-900">
                          {selectedAuction.courierName}
                        </span>{' '}
                        {selectedAuction.courierPlate && (
                          <span className="font-mono text-slate-500">
                            ({selectedAuction.courierPlate})
                          </span>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onBidAccepted(selectedAuction.orderId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {t.viewLiveTrackingBtn}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Live Incoming Bids Sorted Lowest-to-Highest */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">{t.incomingBidsTitle}</h2>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-600">
                    {bids.length} / 3
                  </span>
                </div>

                {bidsLoading ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                    {t.loading}
                  </div>
                ) : bids.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                    <Clock className="w-6 h-6 text-slate-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-900">
                      {t.waitingForBidsTitle}
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      {t.waitingForBidsDesc}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bids.slice(0, 3).map((bid, index) => {
                      const isBest = index === 0;
                      const isAccepted = bid.status === 'accepted';
                      const isRejected = bid.status === 'rejected';
                      const savings = Number((suggestedPrice - bid.amount).toFixed(2));
                      const isApproving = approvingCourierId === bid.courierId;

                      return (
                        <div
                          key={bid.courierId}
                          className={`bg-white rounded-xl border p-5 transition-colors space-y-4 ${
                            isAccepted
                              ? 'border-emerald-300 bg-emerald-50/30'
                              : isBest && selectedAuction.status === 'bidding'
                                ? 'border-blue-300'
                                : 'border-slate-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-xs font-bold font-mono tabular-nums px-2 py-0.5 rounded-md ${
                                    isBest
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  #{index + 1}
                                </span>
                                <span className="text-base font-bold text-slate-900">
                                  {bid.courierMaskedName}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold font-mono tabular-nums text-amber-700">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                  {bid.courierRating.toFixed(1)}
                                </span>
                                {isBest && selectedAuction.status === 'bidding' && (
                                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                    {t.bestOfferTag}
                                  </span>
                                )}
                                {isAccepted && (
                                  <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                                    {t.approvedBtn}
                                  </span>
                                )}
                                {isRejected && (
                                  <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                    {t.verifRejected}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1">
                                  {bid.vehicleType === 'moto' ? (
                                    <Bike className="w-3.5 h-3.5 text-slate-400" />
                                  ) : (
                                    <Truck className="w-3.5 h-3.5 text-slate-400" />
                                  )}
                                  {vehicleLabels[bid.vehicleType]}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                  {formatKm(bid.distanceToPickupKm, lang)}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  ~{bid.etaMinutes} {t.etaMinutesShort}
                                </span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                                {formatTRY(bid.amount, lang)}
                              </div>
                              {savings > 0 && (
                                <div className="text-[11px] font-medium text-emerald-700 font-mono tabular-nums">
                                  -{formatTRY(savings, lang)} ({t.savingsVsSuggested})
                                </div>
                              )}
                            </div>
                          </div>

                          {selectedAuction.status === 'bidding' && (
                            <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                              <button
                                type="button"
                                disabled={approvingCourierId !== null}
                                onClick={() =>
                                  void handleApproveBid(selectedAuction.orderId, bid.courierId)
                                }
                                className={`px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap ${
                                  isBest
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white disabled:bg-slate-300'
                                    : 'bg-blue-700 hover:bg-blue-800 text-white disabled:bg-slate-300'
                                }`}
                              >
                                {isApproving ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    {t.approvingBidBtn}
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {t.approveBidBtn}
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
