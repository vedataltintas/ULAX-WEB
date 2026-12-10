import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Gavel,
  Loader2,
  Lock,
  MapPin,
  Swords,
  TrendingDown,
  Trophy,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatDurationMin, formatKm, formatTRY } from '../lib/pricing';
import { simulateRivalAuctionBid } from '../services/demoSeederService';
import {
  computeBidRank,
  evaluateCourierAuctionEligibility,
  submitOrUpdateCourierBid,
  subscribeCourierParticipatedAuctions,
  subscribeOnlineCourierPresences,
  subscribeOpenBiddingOrders,
} from '../services/firestoreService';
import {
  CourierPresence,
  CourierProfile,
  getPackageLabels,
  getVehicleLabels,
  OrderRecord,
} from '../types/logistics';

interface CourierAuctionsPanelProps {
  courier: CourierProfile;
  isAdmin: boolean;
  onGoToActiveDeliveries: () => void;
  onOpenAuctionsChange?: (orders: OrderRecord[]) => void;
}

export const CourierAuctionsPanel: React.FC<CourierAuctionsPanelProps> = ({
  courier,
  isAdmin,
  onGoToActiveDeliveries,
  onOpenAuctionsChange,
}) => {
  const { lang, t } = useLanguage();
  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);

  const [openAuctions, setOpenAuctions] = useState<OrderRecord[]>([]);
  const [participatedAuctions, setParticipatedAuctions] = useState<OrderRecord[]>([]);
  const [onlinePresences, setOnlinePresences] = useState<CourierPresence[]>([]);
  const [bidInputs, setBidInputs] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [simBusyOrderId, setSimBusyOrderId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    const unsubOpen = subscribeOpenBiddingOrders(courier.vehicleType, (orders) => {
      setOpenAuctions(orders);
      onOpenAuctionsChange?.(orders);
    });
    const unsubParticipated = subscribeCourierParticipatedAuctions(
      courier.uid,
      setParticipatedAuctions
    );
    const unsubPresences = subscribeOnlineCourierPresences(
      courier.vehicleType,
      setOnlinePresences
    );
    return () => {
      unsubOpen();
      unsubParticipated();
      unsubPresences();
    };
  }, [courier.uid, courier.vehicleType, onOpenAuctionsChange]);

  const enrichedAuctions = useMemo(() => {
    return openAuctions
      .map((order) => ({
        order,
        eligibility: evaluateCourierAuctionEligibility(order, courier, onlinePresences),
        rankInfo: computeBidRank(order, courier.uid),
      }))
      .sort((a, b) => {
        if (a.eligibility.isParticipant !== b.eligibility.isParticipant) {
          return a.eligibility.isParticipant ? -1 : 1;
        }
        return a.eligibility.distanceMeters - b.eligibility.distanceMeters;
      });
  }, [openAuctions, courier, onlinePresences]);

  const closedParticipatedAuctions = useMemo(
    () => participatedAuctions.filter((o) => o.status !== 'bidding'),
    [participatedAuctions]
  );

  const handleSubmitBid = async (order: OrderRecord, isUpdate: boolean) => {
    const raw = (bidInputs[order.orderId] ?? '').trim().replace(',', '.');
    const numeric = Number(raw);
    if (!Number.isFinite(numeric) || numeric < 10 || numeric > 100000) {
      setFeedback({ type: 'error', text: t.bidInvalidError });
      return;
    }

    setBusyOrderId(order.orderId);
    setFeedback(null);
    try {
      await submitOrUpdateCourierBid({
        orderId: order.orderId,
        courier,
        amount: numeric,
      });
      setFeedback({
        type: 'success',
        text: isUpdate ? t.bidUpdatedSuccess : t.bidSubmittedSuccess,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t.bidSubmitError,
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSimulateRivalUndercut = async (order: OrderRecord) => {
    setSimBusyOrderId(order.orderId);
    setFeedback(null);
    try {
      await simulateRivalAuctionBid(order.orderId, order.requiredVehicle);
      setFeedback({ type: 'success', text: t.simulateRivalBidSuccess });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t.rivalFailErr,
      });
    } finally {
      setSimBusyOrderId(null);
    }
  };

  return (
    <div className="p-5 space-y-5 flex-1">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Gavel className="w-3.5 h-3.5 text-blue-700" />
            {t.liveAuctionsHeading} ({enrichedAuctions.length})
          </h2>
          <span className="text-[11px] font-medium text-slate-500">
            {vehicleLabels[courier.vehicleType]}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">{t.liveAuctionsSub}</p>
      </div>

      {feedback && (
        <div
          className={`text-xs rounded-lg px-3 py-2.5 border flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {enrichedAuctions.length === 0 ? (
        <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="font-semibold text-slate-700">{t.noLiveAuctionsTitle}</div>
          <div>{t.noLiveAuctionsDesc}</div>
        </div>
      ) : (
        <div className="space-y-4">
          {enrichedAuctions.map(({ order, eligibility, rankInfo }) => {
            const suggested = order.suggestedPrice ?? order.price;
            const lowest = rankInfo.lowestAmount;
            const currentInput =
              bidInputs[order.orderId] ??
              (rankInfo.myAmount != null
                ? String(Math.round(rankInfo.myAmount))
                : String(Math.max(30, Math.round((lowest ?? suggested) - 5))));
            const parsedInput = Number(currentInput.replace(',', '.'));
            const estimatedNet =
              Number.isFinite(parsedInput) && parsedInput >= 10
                ? Number((parsedInput * 0.82).toFixed(2))
                : null;
            const isBusy = busyOrderId === order.orderId;
            const isSimBusy = simBusyOrderId === order.orderId;

            const rankBadgeStyle =
              rankInfo.rank === 1
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : rankInfo.rank === 2
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-red-50 border-red-300 text-red-900';

            const rankBadgeText =
              rankInfo.rank === 1
                ? t.rank1Badge
                : rankInfo.rank === 2
                  ? t.rank2Badge
                  : t.rank3Badge;

            return (
              <div
                key={order.orderId}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
              >
                {/* Header: Package + Distance + Quota */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {packageLabels[order.packageType].title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        #{order.orderId.slice(0, 6).toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {t.distanceToYou} {formatKm(eligibility.distanceKm, lang)} (~
                      {eligibility.etaMinutes} dk) · {t.routeShort}{' '}
                      {formatKm(order.distanceKm, lang)} ·{' '}
                      {formatDurationMin(order.durationMin, lang)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-400">{t.participantsQuotaLabel}</div>
                    <div className="text-xs font-bold font-mono tabular-nums text-slate-900">
                      {rankInfo.totalBidders} / 3
                    </div>
                  </div>
                </div>

                {/* Live Rank Badge (Prominent, Real-Time via onSnapshot) */}
                {rankInfo.rank !== null && (
                  <div className={`rounded-lg border px-3.5 py-2.5 space-y-1 ${rankBadgeStyle}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {rankInfo.rank === 1 ? (
                          <Trophy className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : (
                          <TrendingDown className="w-4 h-4 shrink-0" />
                        )}
                        <span>{rankBadgeText}</span>
                      </div>
                      {rankInfo.myAmount != null && (
                        <span className="text-sm font-bold font-mono tabular-nums">
                          {formatTRY(rankInfo.myAmount, lang)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] opacity-90">
                      {rankInfo.rank === 1 ? t.rankLeadingHint : t.rankOutbidHint}
                    </p>
                  </div>
                )}

                {/* Route Summary */}
                <div className="space-y-1 text-xs text-slate-700">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                    <span className="line-clamp-1">{order.pickup.address}</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    <span className="line-clamp-1">{order.dropoff.address}</span>
                  </div>
                  {order.biddingNote && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded-md px-2.5 py-1.5 mt-1">
                      <span className="font-semibold text-slate-800">{t.noteShort}</span>{' '}
                      {order.biddingNote}
                    </div>
                  )}
                </div>

                {/* Price Reference Row (Zero Rival PII: Only Suggested & Lowest Bid) */}
                <div className="grid grid-cols-2 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <span className="text-[11px] text-slate-500 block">
                      {t.suggestedStartPrice}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {formatTRY(suggested, lang)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 block">{t.lowestBidLabel}</span>
                    <span className="text-sm font-bold font-mono tabular-nums text-blue-700">
                      {lowest != null ? formatTRY(lowest, lang) : t.noBidsYetLabel}
                    </span>
                  </div>
                </div>

                {/* Eligibility Enforcement / Bid Input Controls */}
                {!eligibility.canBid ? (
                  <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 flex items-start gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold">
                        {eligibility.reason === 'not_nearest_3'
                          ? t.nearest3RestrictedBanner
                          : eligibility.reason === 'quota_full'
                            ? t.quotaFullBanner
                            : t.goOnlineToBidBanner}
                      </div>
                      {eligibility.reason === 'not_nearest_3' && (
                        <div className="text-[11px] text-amber-800 font-mono tabular-nums">
                          {t.nearest3RankPrefix} #{eligibility.nearestRank}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={100000}
                        step="1"
                        value={currentInput}
                        onChange={(e) =>
                          setBidInputs((prev) => ({
                            ...prev,
                            [order.orderId]: e.target.value,
                          }))
                        }
                        placeholder={t.bidAmountPlaceholder}
                        className="w-32 px-3 py-2 text-sm font-mono tabular-nums font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSubmitBid(order, eligibility.isParticipant)}
                        className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          eligibility.isParticipant
                            ? 'bg-blue-700 hover:bg-blue-800 text-white disabled:bg-slate-300'
                            : 'bg-slate-900 hover:bg-blue-700 text-white disabled:bg-slate-300'
                        }`}
                      >
                        {isBusy ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {t.submittingBidBtn}
                          </>
                        ) : eligibility.isParticipant ? (
                          t.updateBidBtn
                        ) : (
                          t.submitBidBtn
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      {estimatedNet != null ? (
                        <span className="text-emerald-700 font-mono tabular-nums font-medium">
                          {t.estimatedNetLabel}: {formatTRY(estimatedNet, lang)}
                        </span>
                      ) : (
                        <span />
                      )}

                      {lowest != null && lowest > 15 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBidInputs((prev) => ({
                              ...prev,
                              [order.orderId]: String(Math.max(10, Math.round(lowest - 5))),
                            }))
                          }
                          className="text-blue-700 hover:text-blue-900 font-semibold underline underline-offset-2 whitespace-nowrap"
                        >
                          {t.quickUndercutBtn} ({formatTRY(Math.max(10, Math.round(lowest - 5)), lang)})
                        </button>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={isSimBusy}
                          onClick={() => void handleSimulateRivalUndercut(order)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                        >
                          <Swords className="w-3 h-3" />
                          {t.simulateRivalBidBtn}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Closed Auctions where this courier participated */}
      {closedParticipatedAuctions.length > 0 && (
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <h3 className="text-xs font-bold text-slate-700">
            {t.closedAuctionsTitle} ({closedParticipatedAuctions.length})
          </h3>
          <div className="space-y-2.5">
            {closedParticipatedAuctions.slice(0, 6).map((order) => {
              const won = order.courierId === courier.uid;
              const cancelled = order.status === 'cancelled';
              return (
                <div
                  key={order.orderId}
                  className={`rounded-lg border p-3.5 space-y-2 ${
                    won
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-600">
                      #{order.orderId.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatTRY(order.finalPrice ?? order.price, lang)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 line-clamp-1">
                    {order.pickup.address} → {order.dropoff.address}
                  </div>
                  <div
                    className={`text-xs font-semibold flex items-center justify-between gap-2 ${
                      won
                        ? 'text-emerald-800'
                        : cancelled
                          ? 'text-slate-600'
                          : 'text-amber-900'
                    }`}
                  >
                    <span>
                      {won
                        ? t.auctionWonNotice
                        : cancelled
                          ? t.auctionCancelledNotice
                          : t.auctionLostNotice}
                    </span>
                    {won && (
                      <button
                        type="button"
                        onClick={onGoToActiveDeliveries}
                        className="inline-flex items-center gap-1 text-emerald-800 hover:text-emerald-950 underline underline-offset-2 whitespace-nowrap shrink-0"
                      >
                        {t.goToActiveDeliveriesBtn}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
