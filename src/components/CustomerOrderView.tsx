import React, { useCallback, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Loader2,
  Package,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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
  PACKAGE_LABELS,
  PackageType,
  SelectedAddress,
  VEHICLE_LABELS,
} from '../types/logistics';
import { AddressAutocompleteInput } from './AddressAutocompleteInput';
import { RouteComputedResult, RoutePolylineLayer } from './RoutePolylineLayer';

interface CustomerOrderViewProps {
  onOrderCreated: (orderId: string) => void;
}

export const CustomerOrderView: React.FC<CustomerOrderViewProps> = ({ onOrderCreated }) => {
  const { firebaseUser, effectiveUid, demoPersonaId, userProfile } = useAuth();

  const [pickup, setPickup] = useState<SelectedAddress | null>(null);
  const [dropoff, setDropoff] = useState<SelectedAddress | null>(null);
  const [pickMode, setPickMode] = useState<'pickup' | 'dropoff' | null>(null);

  const [packageType, setPackageType] = useState<PackageType>('envelope');
  const [packageNote, setPackageNote] = useState('');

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
        address: `Harita Konumu (${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)})`,
        lat: latLng.lat,
        lng: latLng.lng,
      };

      if (pickMode === 'pickup') {
        setPickup(selected);
        setPickMode(dropoff ? null : 'dropoff');
      } else {
        setDropoff(selected);
        setPickMode(null);
      }
    },
    [pickMode, dropoff]
  );

  // Fallback straight-line estimate only if route API fails, otherwise exact Google Maps Routes API distance
  const effectiveDistanceKm =
    routeMetrics?.distanceKm ??
    (pickup && dropoff
      ? Math.max(0.8, computeDistanceKm(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng) * 1.25)
      : null);

  const effectiveDurationMin =
    routeMetrics?.durationMin ??
    (effectiveDistanceKm ? Math.max(8, Math.round(effectiveDistanceKm * 2.8)) : null);

  const pricing =
    effectiveDistanceKm != null ? calculateDeliveryPrice(packageType, effectiveDistanceKm) : null;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveUid || !pickup || !dropoff || !effectiveDistanceKm || !effectiveDurationMin) {
      setSubmitError('Lütfen alım ve teslimat adreslerini seçin.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const orderId = await createDeliveryOrder({
        customerId: effectiveUid,
        customerName: userProfile?.fullName || firebaseUser?.displayName || 'Müşteri',
        packageType,
        packageNote,
        pickup,
        dropoff,
        distanceKm: effectiveDistanceKm,
        durationMin: effectiveDurationMin,
      });
      onOrderCreated(orderId);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Sipariş oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-64px)]">
      {/* Left Structured Order Form Panel */}
      <div className="w-full lg:w-[440px] xl:w-[460px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col overflow-y-auto shrink-0">
        <div className="p-6 border-b border-slate-200 space-y-1">
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">Yeni Kurye Gönderisi</h1>
          <p className="text-sm text-slate-500">
            Adresleri arayın veya harita üzerinden işaretleyin; mesafe ve ücret anında hesaplansın.
          </p>
        </div>

        <form onSubmit={handleCreateOrder} className="p-6 space-y-6 flex-1 flex flex-col">
          {/* Address Pickers */}
          <div className="space-y-4">
            <AddressAutocompleteInput
              id="pickup-address"
              label="Alım Noktası (Nereden)"
              placeholder="Cadde, mahalle veya iş yeri ara..."
              value={pickup}
              onSelect={(addr) => {
                setPickup(addr);
                if (!addr) setRouteMetrics(null);
              }}
              isPickingOnMap={pickMode === 'pickup'}
              onTogglePickOnMap={() => setPickMode(pickMode === 'pickup' ? null : 'pickup')}
              accentColor="blue"
            />

            <AddressAutocompleteInput
              id="dropoff-address"
              label="Teslimat Noktası (Nereye)"
              placeholder="Teslimat adresini ara..."
              value={dropoff}
              onSelect={(addr) => {
                setDropoff(addr);
                if (!addr) setRouteMetrics(null);
              }}
              isPickingOnMap={pickMode === 'dropoff'}
              onTogglePickOnMap={() => setPickMode(pickMode === 'dropoff' ? null : 'dropoff')}
              accentColor="emerald"
            />
          </div>

          {/* Package & Vehicle Selector */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700 block">Paket ve Araç Tipi</span>
            <div className="grid grid-cols-1 gap-2">
              {(['envelope', 'small_box', 'pallet'] as PackageType[]).map((type) => {
                const info = PACKAGE_LABELS[type];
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
                          {VEHICLE_LABELS[info.vehicle]} · {info.maxWeight}
                        </div>
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Delivery Note */}
          <div className="space-y-1.5">
            <label htmlFor="package-note" className="text-xs font-semibold text-slate-700 block">
              Kurye Notu (İsteğe Bağlı)
            </label>
            <input
              id="package-note"
              type="text"
              maxLength={240}
              value={packageNote}
              onChange={(e) => setPackageNote(e.target.value)}
              placeholder="Örn: Kat 3, resepsiyona teslim edilebilir"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          {/* Live Pricing Breakdown */}
          <div className="pt-4 border-t border-slate-200 space-y-3 mt-auto">
            {routeLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                Google Maps Routes API ile mesafe ve süre hesaplanıyor...
              </div>
            )}

            {routeError && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {routeError} Tahmini kuş uçuşu katsayısıyla fiyat gösteriliyor.
              </div>
            )}

            {pricing && effectiveDistanceKm != null && effectiveDurationMin != null ? (
              <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Mesafe · Tahmini Süre</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatKm(effectiveDistanceKm)} · {formatDurationMin(effectiveDurationMin)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Taban Ücret + Mesafe</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatTRY(pricing.baseFee)} + {formatTRY(pricing.distanceFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Kurye Kazancı (%82) · Platform (%18)</span>
                  <span className="font-mono tabular-nums">
                    {formatTRY(pricing.courierEarning)} · {formatTRY(pricing.commission)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-slate-900">Toplam Tutar</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {formatTRY(pricing.totalPrice)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
                Fiyat hesaplaması için alım ve teslimat noktalarını seçin. Harita üzerinden tek
                tıkla da işaretleyebilirsiniz.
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
                  Sipariş Oluşturuluyor...
                </>
              ) : (
                <>
                  Kurye Çağır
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
            <span>
              {pickMode === 'pickup'
                ? 'Alım noktası için haritaya tıklayın'
                : 'Teslimat noktası için haritaya tıklayın'}
            </span>
            <button
              type="button"
              onClick={() => setPickMode(null)}
              className="text-slate-300 hover:text-white underline"
            >
              Vazgeç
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
            <AdvancedMarker position={{ lat: pickup.lat, lng: pickup.lng }} title="Alım Noktası">
              <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" glyphText="A" />
            </AdvancedMarker>
          )}

          {dropoff && (
            <AdvancedMarker
              position={{ lat: dropoff.lat, lng: dropoff.lng }}
              title="Teslimat Noktası"
            >
              <Pin background="#059669" borderColor="#065F46" glyphColor="#FFFFFF" glyphText="B" />
            </AdvancedMarker>
          )}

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
