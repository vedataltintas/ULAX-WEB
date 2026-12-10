import React, { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Gavel,
  Loader2,
  Package,
  Truck,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  calculateDeliveryPrice,
  computeDistanceKm,
  formatDurationMin,
  formatKm,
  formatTRY,
} from '../lib/pricing';
import { BURSA_CENTER } from '../services/demoSeederService';
import { createDeliveryOrder, DEFAULT_ISTANBUL_CENTER } from '../services/firestoreService';
import {
  getPackageLabels,
  getVehicleLabels,
  PackageType,
  PricingMode,
  SelectedAddress,
} from '../types/logistics';
import { AddressAutocompleteInput } from './AddressAutocompleteInput';
import {
  FALLBACK_ROAD_FACTOR,
  RouteComputedResult,
  RoutePolylineLayer,
} from './RoutePolylineLayer';

interface CustomerOrderViewProps {
  onOrderCreated: (orderId: string, pricingMode: PricingMode) => void;
}

const MapFocusController: React.FC<{
  pickup: SelectedAddress | null;
  dropoff: SelectedAddress | null;
}> = ({ pickup, dropoff }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    if (pickup && dropoff && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend({ lat: pickup.lat, lng: pickup.lng });
      bounds.extend({ lat: dropoff.lat, lng: dropoff.lng });
      map.fitBounds(bounds, 72);
      return;
    }

    const singleTarget = pickup ?? dropoff;
    if (singleTarget) {
      map.panTo({ lat: singleTarget.lat, lng: singleTarget.lng });
      const currentZoom = map.getZoom() ?? 12;
      if (currentZoom < 15) {
        map.setZoom(15);
      }
    }
  }, [map, pickup?.lat, pickup?.lng, dropoff?.lat, dropoff?.lng]);

  return null;
};

export const CustomerOrderView: React.FC<CustomerOrderViewProps> = ({ onOrderCreated }) => {
  const { lang, t } = useLanguage();
  const { firebaseUser, effectiveUid, demoPersonaId, userProfile } = useAuth();

  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);

  const [pickup, setPickup] = useState<SelectedAddress | null>(null);
  const [dropoff, setDropoff] = useState<SelectedAddress | null>(null);
  const [pickMode, setPickMode] = useState<'pickup' | 'dropoff' | null>(null);

  const [packageType, setPackageType] = useState<PackageType>('envelope');
  const [packageNote, setPackageNote] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>('fixed');
  const [maxBudgetInput, setMaxBudgetInput] = useState('');
  const [biddingNote, setBiddingNote] = useState('');

  const [routeMetrics, setRouteMetrics] = useState<RouteComputedResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail.latLng;
      if (!latLng || !pickMode) return;

      const selected: SelectedAddress = {
        address: `${t.mapLocationPrefix} (${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)})`,
        lat: latLng.lat,
        lng: latLng.lng,
      };

      setRouteMetrics(null);
      if (pickMode === 'pickup') {
        setPickup(selected);
        setPickMode(dropoff ? null : 'dropoff');
      } else {
        setDropoff(selected);
        setPickMode(null);
      }
    },
    [pickMode, dropoff, t.mapLocationPrefix]
  );

  // Fallback haversine x 1.3 road factor when Google Routes API is unavailable, otherwise exact Routes API distance
  const effectiveDistanceKm =
    routeMetrics?.distanceKm ??
    (pickup && dropoff
      ? Math.max(
          0.8,
          Number(
            (
              computeDistanceKm(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng) *
              FALLBACK_ROAD_FACTOR
            ).toFixed(2)
          )
        )
      : null);

  const effectiveDurationMin =
    routeMetrics?.durationMin ??
    (effectiveDistanceKm ? Math.max(5, Math.round(effectiveDistanceKm * 2.8)) : null);

  const pricing =
    effectiveDistanceKm != null ? calculateDeliveryPrice(packageType, effectiveDistanceKm) : null;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveUid || !pickup || !dropoff || !effectiveDistanceKm || !effectiveDurationMin) {
      setSubmitError(t.selectBothAddressesError);
      return;
    }

    let parsedMaxBudget: number | null = null;
    if (pricingMode === 'bidding' && maxBudgetInput.trim().length > 0) {
      const normalized = Number(maxBudgetInput.replace(',', '.'));
      if (!Number.isFinite(normalized) || normalized < 10 || normalized > 100000) {
        setSubmitError(t.bidInvalidError);
        return;
      }
      parsedMaxBudget = normalized;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const orderId = await createDeliveryOrder({
        customerId: effectiveUid,
        customerName:
          userProfile?.fullName ||
          firebaseUser?.displayName ||
          firebaseUser?.phoneNumber ||
          t.roleCustomer,
        packageType,
        packageNote,
        pickup,
        dropoff,
        distanceKm: effectiveDistanceKm,
        durationMin: effectiveDurationMin,
        pricingMode,
        maxBudget: parsedMaxBudget,
        biddingNote: pricingMode === 'bidding' ? biddingNote : '',
      });
      onOrderCreated(orderId, pricingMode);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t.orderCreateError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-64px)]">
      {/* Left Structured Order Form Panel */}
      <div className="w-full lg:w-[440px] xl:w-[460px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col overflow-y-auto shrink-0">
        <div className="p-6 border-b border-slate-200 space-y-1">
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">{t.newOrderHeading}</h1>
          <p className="text-sm text-slate-500">{t.newOrderSubheading}</p>
        </div>

        <form onSubmit={handleCreateOrder} className="p-6 space-y-6 flex-1 flex flex-col">
          {/* Address Pickers */}
          <div className="space-y-4">
            <AddressAutocompleteInput
              id="pickup-address"
              label={t.pickupLabel}
              placeholder={t.pickupPlaceholder}
              value={pickup}
              onSelect={(addr) => {
                setPickup(addr);
                setRouteMetrics(null);
              }}
              isPickingOnMap={pickMode === 'pickup'}
              onTogglePickOnMap={() => setPickMode(pickMode === 'pickup' ? null : 'pickup')}
              accentColor="blue"
            />

            <AddressAutocompleteInput
              id="dropoff-address"
              label={t.dropoffLabel}
              placeholder={t.dropoffPlaceholder}
              value={dropoff}
              onSelect={(addr) => {
                setDropoff(addr);
                setRouteMetrics(null);
              }}
              isPickingOnMap={pickMode === 'dropoff'}
              onTogglePickOnMap={() => setPickMode(pickMode === 'dropoff' ? null : 'dropoff')}
              accentColor="emerald"
            />
          </div>

          {/* Package & Vehicle Selector */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700 block">
              {t.packageAndVehicleLabel}
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(['envelope', 'small_box', 'pallet'] as PackageType[]).map((type) => {
                const info = packageLabels[type];
                const isSelected = packageType === type;
                const Icon = type === 'pallet' ? Truck : type === 'small_box' ? Package : Bike;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPackageType(type)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/50 text-slate-900'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isSelected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">{info.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {vehicleLabels[info.vehicle]} · {info.maxWeight}
                        </div>
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dispatch & Pricing Mode Selector (Fixed vs Bidding) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700 block">
              {t.orderModeLabel}
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setPricingMode('fixed')}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                  pricingMode === 'fixed'
                    ? 'border-blue-700 bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Zap
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      pricingMode === 'fixed' ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {t.orderModeFixedTitle}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{t.orderModeFixedSub}</div>
                  </div>
                </div>
                {pricingMode === 'fixed' && (
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setPricingMode('bidding')}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                  pricingMode === 'bidding'
                    ? 'border-blue-700 bg-blue-50/50 text-slate-900'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Gavel
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      pricingMode === 'bidding' ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {t.orderModeBiddingTitle}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{t.orderModeBiddingSub}</div>
                  </div>
                </div>
                {pricingMode === 'bidding' && (
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Optional Auction Budget & Note when Bidding Mode is Active */}
          {pricingMode === 'bidding' && (
            <div className="space-y-3 bg-blue-50/40 border border-blue-200 rounded-lg p-4">
              <div className="space-y-1.5">
                <label htmlFor="max-budget" className="text-xs font-semibold text-slate-700 block">
                  {t.maxBudgetLabel}
                </label>
                <input
                  id="max-budget"
                  type="number"
                  min={10}
                  max={100000}
                  step="1"
                  value={maxBudgetInput}
                  onChange={(e) => setMaxBudgetInput(e.target.value)}
                  placeholder={
                    pricing ? `${Math.round(pricing.totalPrice)}` : t.maxBudgetPlaceholder
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="bidding-note" className="text-xs font-semibold text-slate-700 block">
                  {t.biddingNoteLabel}
                </label>
                <input
                  id="bidding-note"
                  type="text"
                  maxLength={240}
                  value={biddingNote}
                  onChange={(e) => setBiddingNote(e.target.value)}
                  placeholder={t.biddingNotePlaceholder}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{t.biddingRuleInfo}</p>
            </div>
          )}

          {/* Delivery Note */}
          <div className="space-y-1.5">
            <label htmlFor="package-note" className="text-xs font-semibold text-slate-700 block">
              {t.courierNoteLabel}
            </label>
            <input
              id="package-note"
              type="text"
              maxLength={240}
              value={packageNote}
              onChange={(e) => setPackageNote(e.target.value)}
              placeholder={t.courierNotePlaceholder}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          {/* Live Pricing Breakdown */}
          <div className="pt-4 border-t border-slate-200 space-y-3 mt-auto">
            {routeLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                {t.calculatingRoute}
              </div>
            )}

            {routeError && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {routeError} {t.routeFallbackSuffix}
              </div>
            )}

            {pricing && effectiveDistanceKm != null && effectiveDurationMin != null ? (
              <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>{t.distanceAndDuration}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatKm(effectiveDistanceKm, lang)} ·{' '}
                    {formatDurationMin(effectiveDurationMin, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>{t.basePlusDistance}</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatTRY(pricing.baseFee, lang)} + {formatTRY(pricing.distanceFee, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{t.earningsSplit}</span>
                  <span className="font-mono tabular-nums">
                    {formatTRY(pricing.courierEarning, lang)} · {formatTRY(pricing.commission, lang)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {pricingMode === 'bidding' ? t.suggestedStartPrice : t.totalAmount}
                  </span>
                  <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {formatTRY(pricing.totalPrice, lang)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
                {t.selectAddressesHint}
              </div>
            )}

            {submitError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={!pickup || !dropoff || submitting || routeLoading}
              className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {pricingMode === 'bidding' ? t.openingAuctionBtn : t.creatingOrder}
                </>
              ) : pricingMode === 'bidding' ? (
                <>
                  <Gavel className="w-4 h-4" />
                  {t.openAuctionBtn}
                </>
              ) : (
                <>
                  {t.callCourier}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Right Live Interactive Google Map */}
      <div className="flex-1 relative min-h-[460px] lg:min-h-0 bg-slate-100">
        {pickMode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-lg shadow-md flex items-center gap-3">
            <span>{pickMode === 'pickup' ? t.mapBannerPickup : t.mapBannerDropoff}</span>
            <button
              type="button"
              onClick={() => setPickMode(null)}
              className="text-slate-300 hover:text-white underline"
            >
              {t.cancel}
            </button>
          </div>
        )}

        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={demoPersonaId ? BURSA_CENTER : DEFAULT_ISTANBUL_CENTER}
          defaultZoom={12}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          onClick={handleMapClick}
          className="w-full h-full min-h-[460px]"
        >
          {pickup && (
            <AdvancedMarker position={{ lat: pickup.lat, lng: pickup.lng }} title={t.markerPickup}>
              <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" glyphText="A" />
            </AdvancedMarker>
          )}

          {dropoff && (
            <AdvancedMarker
              position={{ lat: dropoff.lat, lng: dropoff.lng }}
              title={t.markerDropoff}
            >
              <Pin background="#059669" borderColor="#065F46" glyphColor="#FFFFFF" glyphText="B" />
            </AdvancedMarker>
          )}

          <MapFocusController pickup={pickup} dropoff={dropoff} />

          <RoutePolylineLayer
            origin={pickup ? { lat: pickup.lat, lng: pickup.lng } : null}
            destination={dropoff ? { lat: dropoff.lat, lng: dropoff.lng } : null}
            onRouteComputed={setRouteMetrics}
            onRouteError={setRouteError}
            onRouteLoading={setRouteLoading}
          />
        </GoogleMap>
      </div>
    </div>
  );
};
