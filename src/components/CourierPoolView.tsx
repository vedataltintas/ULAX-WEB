import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Crosshair,
  FastForward,
  Gavel,
  KeyRound,
  Loader2,
  MapPin,
  Navigation,
  Power,
  ShieldCheck,
  Swords,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  COURIER_SEARCH_RADIUS_METERS,
  formatDurationMin,
  formatKm,
  formatTRY,
  MIN_GPS_UPDATE_METERS,
} from '../lib/pricing';
import {
  advanceCoordinateTowardTarget,
  simulateRivalCourierClaim,
} from '../services/demoSeederService';
import {
  acceptOrderWithTransaction,
  DEFAULT_ISTANBUL_CENTER,
  markOrderDelivered,
  markOrderPickedUp,
  registerOrUpdateCourierProfile,
  subscribeCourierAssignedOrders,
  subscribeNearbySearchingOrders,
  subscribeOpenBiddingOrders,
  syncCourierPresence,
  updateCourierOnlineAndLocation,
} from '../services/firestoreService';
import {
  getCurrentLocation,
  isNativePlatform,
  watchLocation,
} from '../services/nativeService';
import {
  getEffectiveVerificationStatus,
  getPackageLabels,
  getStatusMeta,
  getVehicleLabels,
  OrderRecord,
  VehicleType,
} from '../types/logistics';
import { CourierAuctionsPanel } from './CourierAuctionsPanel';
import { CourierKycView } from './CourierKycView';
import { RoutePolylineLayer } from './RoutePolylineLayer';

interface CourierPoolViewProps {
  initialTab?: 'pool' | 'auctions';
  onGoToAdmin?: () => void;
}

export const CourierPoolView: React.FC<CourierPoolViewProps> = ({
  initialTab = 'pool',
  onGoToAdmin,
}) => {
  const { firebaseUser, effectiveUid, userProfile, courierProfile, authReady, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);
  const statusMeta = getStatusMeta(lang);

  // Registration form state
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    courierProfile?.vehicleType ?? 'moto'
  );
  const [plateNumber, setPlateNumber] = useState(courierProfile?.plateNumber ?? '');
  const [licenseClass, setLicenseClass] = useState(courierProfile?.licenseClass ?? 'A2');
  const [documentRef, setDocumentRef] = useState(courierProfile?.documentRef ?? '');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Operational state
  const [radiusMeters, setRadiusMeters] = useState<number>(COURIER_SEARCH_RADIUS_METERS);
  const [nearbyOrders, setNearbyOrders] = useState<
    Array<OrderRecord & { distanceToPickupMeters: number }>
  >([]);
  const [assignedOrders, setAssignedOrders] = useState<OrderRecord[]>([]);
  const [moveMode, setMoveMode] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [lastRivalOrderId, setLastRivalOrderId] = useState<string | null>(null);
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [dismissedNoticeUid, setDismissedNoticeUid] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pool' | 'auctions'>(initialTab);
  const [openAuctions, setOpenAuctions] = useState<OrderRecord[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const uid = effectiveUid;
  const courierLat = courierProfile?.location.geopoint.latitude ?? DEFAULT_ISTANBUL_CENTER.lat;
  const courierLng = courierProfile?.location.geopoint.longitude ?? DEFAULT_ISTANBUL_CENTER.lng;
  const courierVerified = courierProfile?.isVerified ?? false;
  const courierVehicle = courierProfile?.vehicleType;

  // Keep zero-PII proximity index synced for verified couriers
  useEffect(() => {
    if (!authReady || !courierProfile?.isVerified) return;
    void syncCourierPresence(courierProfile);
  }, [authReady, courierProfile?.uid, courierProfile?.isVerified, courierProfile?.isOnline]);

  // Subscribe to assigned orders
  useEffect(() => {
    if (!authReady || !uid || !courierProfile) return;
    return subscribeCourierAssignedOrders(uid, setAssignedOrders);
  }, [authReady, uid, courierProfile?.uid]);

  // Subscribe to open bidding orders count & map markers for verified couriers
  useEffect(() => {
    if (!authReady || !uid || !courierVerified || !courierVehicle) {
      setOpenAuctions([]);
      return;
    }
    return subscribeOpenBiddingOrders(courierVehicle, setOpenAuctions);
  }, [authReady, uid, courierVerified, courierVehicle]);

  // Subscribe to nearby searching orders ONLY when courier is verified (enforced by Firestore rules too!)
  useEffect(() => {
    if (!authReady || !uid || !courierVerified || !courierVehicle) {
      setNearbyOrders([]);
      return;
    }
    return subscribeNearbySearchingOrders({
      lat: courierLat,
      lng: courierLng,
      vehicleType: courierVehicle,
      radiusMeters,
      onData: setNearbyOrders,
    });
  }, [authReady, uid, courierVerified, courierVehicle, courierLat, courierLng, radiusMeters]);

  const activeAssignedOrders = useMemo(
    () => assignedOrders.filter((o) => o.status === 'accepted' || o.status === 'picked_up'),
    [assignedOrders]
  );

  const deliveredEarnings = useMemo(
    () =>
      assignedOrders
        .filter((o) => o.status === 'delivered')
        .reduce((sum, o) => sum + o.courierEarning, 0),
    [assignedOrders]
  );

  const activeOrderIds = useMemo(
    () => activeAssignedOrders.map((o) => o.orderId),
    [activeAssignedOrders]
  );

  const handleRegisterCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setRegSubmitting(true);
    setRegError(null);
    try {
      let initLat = DEFAULT_ISTANBUL_CENTER.lat;
      let initLng = DEFAULT_ISTANBUL_CENTER.lng;

      try {
        const pos = await getCurrentLocation({ timeout: 4000 });
        initLat = pos.lat;
        initLng = pos.lng;
      } catch {
        // Use default center when geolocation is unavailable or denied
      }

      await registerOrUpdateCourierProfile({
        uid,
        fullName: userProfile?.fullName || firebaseUser?.displayName || t.roleCourier,
        phone: userProfile?.phone || userProfile?.phoneNumber || '',
        vehicleType,
        plateNumber,
        licenseClass,
        documentRef,
        lat: initLat,
        lng: initLng,
        isAdminUser: isAdmin,
      });
    } catch (err) {
      setRegError(err instanceof Error ? err.message : t.courierRegError);
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleToggleOnline = async () => {
    if (!courierProfile) return;
    setActionError(null);
    try {
      await updateCourierOnlineAndLocation({
        courier: courierProfile,
        isOnline: !courierProfile.isOnline,
        lat: courierLat,
        lng: courierLng,
        forceLocationWrite: true,
        activeOrderIds,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.onlineToggleErr);
    }
  };

  const handleLocationMove = useCallback(
    async (nextLat: number, nextLng: number) => {
      if (!courierProfile) return;
      setActionError(null);
      setLocationNotice(null);
      try {
        const result = await updateCourierOnlineAndLocation({
          courier: courierProfile,
          isOnline: courierProfile.isOnline,
          lat: nextLat,
          lng: nextLng,
          forceLocationWrite: false,
          activeOrderIds,
        });
        if (!result.locationWritten) {
          setLocationNotice(
            lang === 'en'
              ? `Location change ${result.movedMeters} m (< ${MIN_GPS_UPDATE_METERS} m threshold) — Firestore write skipped for cost optimization.`
              : `Konum değişimi ${result.movedMeters} m (< ${MIN_GPS_UPDATE_METERS} m eşiği) — Firestore yazımı maliyet optimizasyonu için atlandı.`
          );
        } else {
          setLocationNotice(
            lang === 'en'
              ? `Location updated by ${result.movedMeters} m${
                  activeOrderIds.length > 0 ? ' and synced live to active orders.' : '.'
                }`
              : `Konum ${result.movedMeters} m güncellendi${
                  activeOrderIds.length > 0 ? ' ve aktif siparişe canlı yansıtıldı.' : '.'
                }`
          );
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : t.locationUpdateErr);
      }
    },
    [courierProfile, activeOrderIds, lang, t.locationUpdateErr]
  );

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (!moveMode || !e.detail.latLng) return;
      void handleLocationMove(e.detail.latLng.lat, e.detail.latLng.lng);
      setMoveMode(false);
    },
    [moveMode, handleLocationMove]
  );

  const handleGpsLocate = async () => {
    setActionError(null);
    try {
      const pos = await getCurrentLocation({ timeout: 6000 });
      await handleLocationMove(pos.lat, pos.lng);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `${err.message} (${t.moveOnMapBtn})`
          : t.gpsFallbackErr
      );
    }
  };

  // Continuous native GPS watch while verified courier is online (throttled at >= 50m in updateCourierOnlineAndLocation)
  useEffect(() => {
    if (!isNativePlatform() || !courierProfile?.isVerified || !courierProfile.isOnline) {
      return;
    }
    let active = true;
    let stopWatch: (() => Promise<void>) | null = null;

    void watchLocation(
      (point) => {
        if (!active) return;
        void handleLocationMove(point.lat, point.lng);
      },
      (err) => {
        if (!active) return;
        setActionError(err.message);
      }
    ).then((handle) => {
      if (!active) {
        void handle.stop();
      } else {
        stopWatch = handle.stop;
      }
    });

    return () => {
      active = false;
      if (stopWatch) {
        void stopWatch();
      }
    };
  }, [courierProfile?.uid, courierProfile?.isVerified, courierProfile?.isOnline, handleLocationMove]);

  /**
   * Debug Simulation 1: Advance courier GPS 200m toward active delivery destination
   * (or pickup point if accepted / nearest searching order if idle).
   */
  const handleSimulateAdvance200m = async () => {
    if (!courierProfile) return;
    setSimBusy(true);
    setActionError(null);
    setActionSuccess(null);
    setLocationNotice(null);

    try {
      const activeOrder = activeAssignedOrders[0] ?? null;
      let targetLat: number;
      let targetLng: number;
      let targetLabel: string;

      if (activeOrder) {
        if (activeOrder.status === 'picked_up') {
          targetLat = activeOrder.dropoff.geopoint.latitude;
          targetLng = activeOrder.dropoff.geopoint.longitude;
          targetLabel = lang === 'en' ? 'delivery point' : 'teslimat noktasına';
        } else {
          targetLat = activeOrder.pickup.geopoint.latitude;
          targetLng = activeOrder.pickup.geopoint.longitude;
          targetLabel = lang === 'en' ? 'pickup point' : 'alım noktasına';
        }
      } else if (nearbyOrders[0]) {
        targetLat = nearbyOrders[0].pickup.geopoint.latitude;
        targetLng = nearbyOrders[0].pickup.geopoint.longitude;
        targetLabel =
          lang === 'en' ? 'nearest order pickup' : 'en yakın siparişin alım noktasına';
      } else {
        targetLat = courierLat + 0.002;
        targetLng = courierLng + 0.002;
        targetLabel = lang === 'en' ? 'northeast' : 'kuzeydoğu yönüne';
      }

      const step = advanceCoordinateTowardTarget(courierLat, courierLng, targetLat, targetLng, 200);
      await updateCourierOnlineAndLocation({
        courier: courierProfile,
        isOnline: courierProfile.isOnline,
        lat: step.lat,
        lng: step.lng,
        forceLocationWrite: true,
        activeOrderIds,
      });

      setLocationNotice(
        step.remainingMeters === 0
          ? lang === 'en'
            ? `Courier reached ${targetLabel} (GeoHash updated).`
            : `Kurye ${targetLabel} ulaştı (GeoHash güncellendi).`
          : lang === 'en'
          ? `Location advanced ${step.movedMeters} m toward ${targetLabel} · Remaining: ${step.remainingMeters} m.`
          : `Konum ${targetLabel} doğru ${step.movedMeters} m ilerletildi · Kalan mesafe: ${step.remainingMeters} m.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.simFailErr);
    } finally {
      setSimBusy(false);
    }
  };

  /**
   * Debug Simulation 2: Rival demo courier claims a searching order first, then
   * tests our runTransaction lock to confirm conflict protection works.
   */
  const handleSimulateRivalClaim = async () => {
    if (!courierProfile) return;
    const targetOrder = nearbyOrders[0];
    if (!targetOrder) {
      setActionError(t.rivalNeedOrderErr);
      return;
    }

    setSimBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const rival = await simulateRivalCourierClaim(
        targetOrder.orderId,
        targetOrder.requiredVehicle
      );
      setLastRivalOrderId(targetOrder.orderId);

      // Immediately execute our real runTransaction to verify lock rejection!
      try {
        await acceptOrderWithTransaction(targetOrder.orderId, courierProfile);
      } catch (txErr) {
        const txMessage = txErr instanceof Error ? txErr.message : String(txErr);
        setActionError(
          lang === 'en'
            ? `Rival Courier (${rival.rivalName} · ${rival.rivalPlate}) claimed #${targetOrder.orderId
                .slice(0, 8)
                .toUpperCase()}. Transaction Test Result: "${txMessage}"`
            : `Rakip Kurye (${rival.rivalName} · ${rival.rivalPlate}) #${targetOrder.orderId
                .slice(0, 8)
                .toUpperCase()} siparişini kaptı. Transaction Test Sonucu: "${txMessage}"`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.rivalFailErr);
    } finally {
      setSimBusy(false);
    }
  };

  const handleRetryRivalTransaction = async () => {
    if (!courierProfile || !lastRivalOrderId) return;
    setSimBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await acceptOrderWithTransaction(lastRivalOrderId, courierProfile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(
        lang === 'en'
          ? `Transaction Lock Verified (#${lastRivalOrderId.slice(0, 8).toUpperCase()}): "${msg}"`
          : `Transaction Kilidi Doğrulandı (#${lastRivalOrderId.slice(0, 8).toUpperCase()}): "${msg}"`
      );
    } finally {
      setSimBusy(false);
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    if (!courierProfile) return;
    setBusyOrderId(orderId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await acceptOrderWithTransaction(orderId, courierProfile);
      setActionSuccess(t.orderAcceptedSuccess);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.orderAcceptErr);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePickedUp = async (orderId: string) => {
    setBusyOrderId(orderId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await markOrderPickedUp(orderId);
      setActionSuccess(t.orderPickedUpSuccess);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.orderUpdateErr);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCompleteDelivery = async (order: OrderRecord) => {
    const enteredPin = pinInputs[order.orderId] ?? '';
    setBusyOrderId(order.orderId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await markOrderDelivered(order.orderId, enteredPin, order.deliveryPin);
      setActionSuccess(
        lang === 'en'
          ? `Delivery PIN verified. ${formatTRY(order.courierEarning, lang)} added to your earnings.`
          : `Teslimat PIN doğrulaması tamamlandı. ${formatTRY(order.courierEarning, lang)} kazancınıza eklendi.`
      );
      setPinInputs((prev) => ({ ...prev, [order.orderId]: '' }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.orderCompleteErr);
    } finally {
      setBusyOrderId(null);
    }
  };

  // Case 1: Courier Profile Not Yet Registered
  if (!courierProfile) {
    return (
      <div className="p-6 lg:p-10 max-w-2xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              {t.courierRegTitle}
            </h1>
            <p className="text-sm text-slate-500">{t.courierRegDesc}</p>
          </div>

          <form onSubmit={handleRegisterCourier} className="space-y-5">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                {t.vehicleTypeLabel}
              </span>
              <div className="grid grid-cols-2 gap-3">
                {(['moto', 'panel_van'] as VehicleType[]).map((vt) => {
                  const active = vehicleType === vt;
                  const Icon = vt === 'moto' ? Bike : Truck;
                  return (
                    <button
                      key={vt}
                      type="button"
                      onClick={() => {
                        setVehicleType(vt);
                        setLicenseClass(vt === 'moto' ? 'A2' : 'B + SRC4');
                      }}
                      className={`p-4 rounded-lg border text-left transition-colors flex items-center gap-3 ${
                        active
                          ? 'border-blue-700 bg-blue-50/50 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {vehicleLabels[vt]}
                        </div>
                        <div className="text-xs text-slate-500">
                          {vt === 'moto' ? t.motoCargoDesc : t.vanCargoDesc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="plate" className="text-xs font-semibold text-slate-700 block">
                  {t.plateLabel}
                </label>
                <input
                  id="plate"
                  required
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  placeholder="16 ULA 101"
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="license" className="text-xs font-semibold text-slate-700 block">
                  {t.licenseClassLabel}
                </label>
                <input
                  id="license"
                  required
                  value={licenseClass}
                  onChange={(e) => setLicenseClass(e.target.value)}
                  placeholder={t.licensePlaceholder}
                  maxLength={32}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="docref" className="text-xs font-semibold text-slate-700 block">
                {t.docRefLabel}
              </label>
              <input
                id="docref"
                required
                value={documentRef}
                onChange={(e) => setDocumentRef(e.target.value)}
                placeholder={t.docRefPlaceholder}
                maxLength={80}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>

            {regError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {regError}
              </div>
            )}

            <button
              type="submit"
              disabled={regSubmitting}
              className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {regSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t.saving}
                </>
              ) : (
                t.createCourierProfileBtn
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Case 2: Courier Registered but KYC Not Yet Approved -> Document Verification Screen
  const verificationStatus = getEffectiveVerificationStatus(courierProfile);
  if (!courierProfile.isVerified || verificationStatus !== 'approved') {
    return (
      <CourierKycView
        courier={courierProfile}
        isAdmin={isAdmin}
        onGoToAdmin={onGoToAdmin}
      />
    );
  }

  // Case 3: Verified Courier Live Pool + Active Deliveries + Live Simulation Controls
  const focusedActiveOrder = activeAssignedOrders[0] ?? null;

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-64px)]">
      {/* Left Operational Queue */}
      <div className="w-full lg:w-[460px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col overflow-y-auto shrink-0">
        {/* Courier Status Header */}
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t.verifiedCourierBadge} · {vehicleLabels[courierProfile.vehicleType]}
              </div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {courierProfile.fullName}{' '}
                <span className="font-mono text-xs font-normal text-slate-500">
                  ({courierProfile.plateNumber})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleToggleOnline()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                courierProfile.isOnline
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {courierProfile.isOnline ? t.onlineStatus : t.offlineStatus}
            </button>
          </div>

          {courierProfile.adminNotice && dismissedNoticeUid !== courierProfile.uid && (
            <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span className="font-medium">{courierProfile.adminNotice}</span>
              </div>
              <button
                type="button"
                aria-label={t.dismissNotice}
                onClick={() => setDismissedNoticeUid(courierProfile.uid)}
                className="text-emerald-700 hover:text-emerald-900 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
            <div>
              <span className="text-[11px] text-slate-500 block">{t.deliveryEarningsLabel}</span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                {formatTRY(deliveredEarnings, lang)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">{t.currentGeohashLabel}</span>
              <span className="text-sm font-mono text-slate-800">
                {courierProfile.location.geohash}
              </span>
            </div>
          </div>

          {/* GPS Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void handleGpsLocate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3.5 h-3.5" />
              {t.getGpsBtn}
            </button>
            <button
              type="button"
              onClick={() => setMoveMode((m) => !m)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                moveMode
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {moveMode ? t.clickOnMap : t.moveOnMapBtn}
            </button>
          </div>

          {/* Live Test Simulation Debug Toolbar */}
          {isAdmin && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500">{t.liveSimTitle}</div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void handleSimulateAdvance200m()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  {t.simAdvanceBtn}
                </button>
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void handleSimulateRivalClaim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Swords className="w-3.5 h-3.5" />
                  {t.simRivalBtn}
                </button>
              </div>
              {lastRivalOrderId && (
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void handleRetryRivalTransaction()}
                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  #{lastRivalOrderId.slice(0, 8).toUpperCase()} {t.simRetryTxPrefix}
                </button>
              )}
            </div>
          )}

          {locationNotice && (
            <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {locationNotice}
            </div>
          )}

          {actionError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {/* Segmented Tab Bar: Order Pool vs Live Auctions */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('pool')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'pool'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.courierTabPool} ({nearbyOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('auctions')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'auctions'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gavel className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t.courierTabAuctions} ({openAuctions.length})
              </span>
            </button>
          </div>
        </div>

        {/* Live Auctions Tab Content */}
        {activeTab === 'auctions' ? (
          <CourierAuctionsPanel
            courier={courierProfile}
            isAdmin={isAdmin}
            onGoToActiveDeliveries={() => setActiveTab('pool')}
            onOpenAuctionsChange={setOpenAuctions}
          />
        ) : (
          <>
        {/* Active Assigned Deliveries */}
        {activeAssignedOrders.length > 0 && (
          <div className="p-5 border-b border-slate-200 bg-blue-50/40 space-y-4">
            <h2 className="text-xs font-bold text-slate-900">
              {t.activeTasksTitle} ({activeAssignedOrders.length})
            </h2>
            {activeAssignedOrders.map((order) => {
              const busy = busyOrderId === order.orderId;
              return (
                <div
                  key={order.orderId}
                  className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        #{order.orderId.slice(0, 8).toUpperCase()} · {order.customerName}
                      </div>
                      <div className={`text-sm font-bold ${statusMeta[order.status].colorClass}`}>
                        {statusMeta[order.status].label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                        +{formatTRY(order.courierEarning, lang)}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {formatKm(order.distanceKm, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="text-slate-400">{t.pickupShort} </span>
                      <span className="text-slate-800 font-medium">{order.pickup.address}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">{t.dropoffShort} </span>
                      <span className="text-slate-800 font-medium">{order.dropoff.address}</span>
                    </div>
                    {order.packageNote && (
                      <div className="text-slate-600 italic">
                        {t.noteShort} {order.packageNote}
                      </div>
                    )}
                  </div>

                  {order.status === 'accepted' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePickedUp(order.orderId)}
                      className="w-full py-2.5 px-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      {busy ? t.updatingBtn : t.pickedUpBtn}
                    </button>
                  )}

                  {order.status === 'picked_up' && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-blue-700" />
                        {t.enterPinPrompt}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={pinInputs[order.orderId] ?? ''}
                          onChange={(e) =>
                            setPinInputs((prev) => ({
                              ...prev,
                              [order.orderId]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          placeholder="0000"
                          className="w-28 px-3 py-2 text-center font-mono text-sm tracking-widest border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                        />
                        <button
                          type="button"
                          disabled={busy || (pinInputs[order.orderId] ?? '').length !== 4}
                          onClick={() => void handleCompleteDelivery(order)}
                          className="flex-1 py-2 px-3 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                        >
                          {busy ? t.confirmingBtn : t.completeDeliveryBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Nearby Searching Orders Pool (GeoHash Radius) */}
        <div className="p-5 space-y-4 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900">
                {t.nearbyPoolTitle} ({nearbyOrders.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                {t.geohashFilterLabel} · {vehicleLabels[courierProfile.vehicleType]}
              </p>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {[5000, 15000, 50000].map((rad) => (
                <button
                  key={rad}
                  type="button"
                  onClick={() => setRadiusMeters(rad)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    radiusMeters === rad
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rad / 1000} km
                </button>
              ))}
            </div>
          </div>

          {!courierProfile.isOnline ? (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
              {t.goOnlineHintPrefix} <strong>{t.onlineStatus}</strong> {t.goOnlineHintSuffix}
            </div>
          ) : nearbyOrders.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1">
              <div className="font-medium text-slate-700">
                {radiusMeters / 1000} km {t.noNearbyOrdersTitle}
              </div>
              <div>{t.noNearbyOrdersDesc}</div>
            </div>
          ) : (
            <div className="space-y-3">
              {nearbyOrders.map((order) => {
                const busy = busyOrderId === order.orderId;
                return (
                  <div
                    key={order.orderId}
                    className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-900">
                          {packageLabels[order.packageType].title}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {t.distanceToYou} {(order.distanceToPickupMeters / 1000).toFixed(1)} km ·{' '}
                          {t.routeShort} {formatKm(order.distanceKm, lang)} ·{' '}
                          {formatDurationMin(order.durationMin, lang)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                          {formatTRY(order.courierEarning, lang)}
                        </div>
                        <div className="text-[11px] text-slate-400">{t.netEarningLabel}</div>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-slate-700">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{order.pickup.address}</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{order.dropoff.address}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAcceptOrder(order.orderId)}
                      className="w-full py-2.5 px-3 bg-slate-900 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          {t.lockingTxBtn}
                        </>
                      ) : (
                        t.acceptOrderBtn
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
          </>
        )}
      </div>

      {/* Right Courier Operational Map (keyed by courierProfile.uid to re-center seamlessly on persona switch) */}
      <div className="flex-1 relative min-h-[460px] lg:min-h-0 bg-slate-100">
        {moveMode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-lg shadow-md flex items-center gap-3">
            <span>{t.moveMapBanner}</span>
            <button
              type="button"
              onClick={() => setMoveMode(false)}
              className="text-slate-300 hover:text-white underline"
            >
              {t.cancel}
            </button>
          </div>
        )}

        <GoogleMap
          key={courierProfile.uid}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat: courierLat, lng: courierLng }}
          defaultZoom={13}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          onClick={handleMapClick}
          className="w-full h-full min-h-[460px]"
        >
          {/* Current Courier Marker */}
          <AdvancedMarker
            position={{ lat: courierLat, lng: courierLng }}
            title={`${t.yourLocationMarker} (${courierProfile.plateNumber})`}
          >
            <Pin background="#0F172A" borderColor="#1E293B" glyphColor="#FFFFFF" glyphText="K" />
          </AdvancedMarker>

          {/* Nearby Searching Order Pickups */}
          {nearbyOrders.map((order) => (
            <AdvancedMarker
              key={order.orderId}
              position={{
                lat: order.pickup.geopoint.latitude,
                lng: order.pickup.geopoint.longitude,
              }}
              title={`${packageLabels[order.packageType].title} — ${formatTRY(order.courierEarning, lang)}`}
            >
              <Pin background="#D97706" borderColor="#92400E" glyphColor="#FFFFFF" glyphText="₺" />
            </AdvancedMarker>
          ))}

          {/* Live Auction Pickups */}
          {openAuctions.map((auction) => (
            <AdvancedMarker
              key={auction.orderId}
              position={{
                lat: auction.pickup.geopoint.latitude,
                lng: auction.pickup.geopoint.longitude,
              }}
              title={`${t.courierTabAuctions}: ${packageLabels[auction.packageType].title}`}
            >
              <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" glyphText="İ" />
            </AdvancedMarker>
          ))}

          {/* Active Order Route */}
          {focusedActiveOrder && (
            <>
              <AdvancedMarker
                position={{
                  lat: focusedActiveOrder.pickup.geopoint.latitude,
                  lng: focusedActiveOrder.pickup.geopoint.longitude,
                }}
                title={t.activePickupMarker}
              >
                <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" glyphText="A" />
              </AdvancedMarker>
              <AdvancedMarker
                position={{
                  lat: focusedActiveOrder.dropoff.geopoint.latitude,
                  lng: focusedActiveOrder.dropoff.geopoint.longitude,
                }}
                title={t.activeDropoffMarker}
              >
                <Pin background="#059669" borderColor="#065F46" glyphColor="#FFFFFF" glyphText="B" />
              </AdvancedMarker>
              <RoutePolylineLayer
                origin={{
                  lat: focusedActiveOrder.pickup.geopoint.latitude,
                  lng: focusedActiveOrder.pickup.geopoint.longitude,
                }}
                destination={{
                  lat: focusedActiveOrder.dropoff.geopoint.latitude,
                  lng: focusedActiveOrder.dropoff.geopoint.longitude,
                }}
              />
            </>
          )}
        </GoogleMap>
      </div>
    </div>
  );
};
