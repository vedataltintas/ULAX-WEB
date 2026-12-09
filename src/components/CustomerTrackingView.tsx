import React, { useEffect, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import {
  Check,
  KeyRound,
  LifeBuoy,
  Loader2,
  Navigation,
  Package,
  Plus,
  Share2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatDurationMin, formatKm, formatTRY } from '../lib/pricing';
import { buildOrderShareUrl, ULAX_LINKS } from '../lib/siteConfig';
import {
  cancelOrder,
  DEFAULT_ISTANBUL_CENTER,
  subscribeCustomerOrders,
} from '../services/firestoreService';
import {
  OrderRecord,
  PACKAGE_LABELS,
  STATUS_META,
  VEHICLE_LABELS,
} from '../types/logistics';
import { RoutePolylineLayer } from './RoutePolylineLayer';

interface CustomerTrackingViewProps {
  initialSelectedOrderId?: string | null;
  onNewOrderClick: () => void;
}

const PROGRESS_STEPS = [
  { key: 'searching', label: 'Kurye Aranıyor' },
  { key: 'accepted', label: 'Kurye Yolda' },
  { key: 'picked_up', label: 'Teslim Alındı' },
  { key: 'delivered', label: 'Teslim Edildi' },
] as const;

export const CustomerTrackingView: React.FC<CustomerTrackingViewProps> = ({
  initialSelectedOrderId,
  onNewOrderClick,
}) => {
  const { effectiveUid, authReady } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialSelectedOrderId ?? null
  );
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const uid = effectiveUid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoading(true);
    const unsub = subscribeCustomerOrders(uid, (list) => {
      setOrders(list);
      setLoading(false);
      setSelectedOrderId((prev) => {
        if (prev && list.some((o) => o.orderId === prev)) return prev;
        if (initialSelectedOrderId && list.some((o) => o.orderId === initialSelectedOrderId)) {
          return initialSelectedOrderId;
        }
        return list[0]?.orderId ?? null;
      });
    });
    return unsub;
  }, [authReady, uid, initialSelectedOrderId]);

  const selectedOrder = orders.find((o) => o.orderId === selectedOrderId) ?? orders[0] ?? null;

  const handleCancel = async (orderId: string) => {
    setCancelling(true);
    setActionError(null);
    try {
      await cancelOrder(orderId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Sipariş iptal edilemedi.');
    } finally {
      setCancelling(false);
    }
  };

  const handleShareOrder = async (order: OrderRecord) => {
    const shareUrl = buildOrderShareUrl(order.orderId);
    const shareText = `ULAX Gönderi Takibi (#${order.orderId.slice(0, 8).toUpperCase()}): ${shareUrl}`;
    setActionError(null);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'ULAX Canlı Gönderi Takibi',
          text: `Gönderi #${order.orderId.slice(0, 8).toUpperCase()} durumunu canlı takip edin.`,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2500);
        return;
      }
      setActionError(shareText);
    } catch {
      // User dismissed native share sheet
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px] text-sm text-slate-500 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
        Gönderileriniz yükleniyor...
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-12 bg-white border border-slate-200 rounded-xl text-center space-y-4">
        <Package className="w-8 h-8 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Henüz gönderiniz yok</h2>
          <p className="text-sm text-slate-500">
            İlk gönderinizi oluşturduğunuzda kurye eşleşmesini, canlı harita konumunu ve teslimat
            PIN kodunu buradan takip edebilirsiniz.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewOrderClick}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          İlk Gönderiyi Oluştur
        </button>
      </div>
    );
  }

  const activeStepIndex = selectedOrder ? STATUS_META[selectedOrder.status].stepIndex : 0;

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-[calc(100vh-64px)]">
      {/* Left Order List & Detail Sidebar */}
      <div className="w-full lg:w-[440px] xl:w-[460px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col overflow-y-auto shrink-0">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-slate-900">Gönderilerim</h1>
            <p className="text-xs text-slate-500 tabular-nums">{orders.length} kayıt</p>
          </div>
          <button
            type="button"
            onClick={onNewOrderClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Gönderi
          </button>
        </div>

        {/* Selected Order Active Details */}
        {selectedOrder && (
          <div className="p-5 border-b border-slate-200 space-y-5 bg-slate-50/60">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-slate-500">
                  #{selectedOrder.orderId.slice(0, 8).toUpperCase()}
                </div>
                <div className={`text-sm font-bold mt-0.5 ${STATUS_META[selectedOrder.status].colorClass}`}>
                  {STATUS_META[selectedOrder.status].label}
                </div>
              </div>
              <div className="text-right">
                <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {formatTRY(selectedOrder.price)}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {formatKm(selectedOrder.distanceKm)} · {formatDurationMin(selectedOrder.durationMin)}
                </div>
              </div>
            </div>

            {/* 4-Step Progress Indicator */}
            {selectedOrder.status !== 'cancelled' && (
              <div className="grid grid-cols-4 gap-1.5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = idx <= activeStepIndex;
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          completed ? 'bg-blue-700' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`text-[11px] leading-tight ${
                          completed ? 'font-semibold text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 4-Digit Delivery PIN Box */}
            {selectedOrder.status !== 'cancelled' && (
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-blue-700 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">Teslimat Onay PIN Kodu</div>
                    <div className="text-[11px] text-slate-500">
                      Paketi teslim alırken kuryeye bu kodu söyleyin
                    </div>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xl font-bold tracking-widest text-slate-900 bg-slate-100 px-3 py-1 rounded-md">
                  {selectedOrder.deliveryPin}
                </span>
              </div>
            )}

            {/* Addresses & Courier Info */}
            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-slate-500 block">Alım Adresi</span>
                <span className="font-medium text-slate-900">{selectedOrder.pickup.address}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Teslimat Adresi</span>
                <span className="font-medium text-slate-900">{selectedOrder.dropoff.address}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-slate-600">
                <span>
                  {PACKAGE_LABELS[selectedOrder.packageType].title} ·{' '}
                  {VEHICLE_LABELS[selectedOrder.requiredVehicle]}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  GeoHash: {selectedOrder.pickup.geohash}
                </span>
              </div>

              {selectedOrder.courierId && (
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block">Atanan Kurye</span>
                    <span className="font-semibold text-slate-900">
                      {selectedOrder.courierName} ·{' '}
                      <span className="font-mono">{selectedOrder.courierPlate}</span>
                    </span>
                  </div>
                  {selectedOrder.courierLocation && (
                    <div className="text-right font-mono text-[11px] text-blue-700 flex items-center gap-1">
                      <Navigation className="w-3 h-3" />
                      Canlı GPS
                    </div>
                  )}
                </div>
              )}
            </div>

            {actionError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {actionError}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleShareOrder(selectedOrder)}
                className="flex-1 py-2 px-3 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                {shareCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Takip Linki Kopyalandı
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-blue-700" />
                    Takip Linkini Paylaş
                  </>
                )}
              </button>
              <a
                href={ULAX_LINKS.support}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LifeBuoy className="w-3.5 h-3.5 text-slate-500" />
                Destek
              </a>
            </div>

            {selectedOrder.status === 'searching' && (
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleCancel(selectedOrder.orderId)}
                className="w-full py-2 px-3 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                {cancelling ? 'İptal Ediliyor...' : 'Siparişi İptal Et'}
              </button>
            )}
          </div>
        )}

        {/* Order History List */}
        <div className="divide-y divide-slate-100">
          {orders.map((order) => {
            const active = selectedOrder?.orderId === order.orderId;
            return (
              <button
                key={order.orderId}
                type="button"
                onClick={() => setSelectedOrderId(order.orderId)}
                className={`w-full text-left px-5 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                  active ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {order.dropoff.address}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span className={STATUS_META[order.status].colorClass}>
                      {STATUS_META[order.status].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{PACKAGE_LABELS[order.packageType].title}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold font-mono tabular-nums text-slate-900">
                    {formatTRY(order.price)}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                    {formatKm(order.distanceKm)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Live Tracking Map */}
      <div className="flex-1 min-h-[460px] lg:min-h-0 bg-slate-100">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={
            selectedOrder
              ? {
                  lat: selectedOrder.pickup.geopoint.latitude,
                  lng: selectedOrder.pickup.geopoint.longitude,
                }
              : DEFAULT_ISTANBUL_CENTER
          }
          defaultZoom={12}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          className="w-full h-full min-h-[460px]"
        >
          {selectedOrder && (
            <>
              <AdvancedMarker
                position={{
                  lat: selectedOrder.pickup.geopoint.latitude,
                  lng: selectedOrder.pickup.geopoint.longitude,
                }}
                title="Alım Noktası"
              >
                <Pin background="#1D4ED8" borderColor="#1E3A8A" glyphColor="#FFFFFF" glyphText="A" />
              </AdvancedMarker>

              <AdvancedMarker
                position={{
                  lat: selectedOrder.dropoff.geopoint.latitude,
                  lng: selectedOrder.dropoff.geopoint.longitude,
                }}
                title="Teslimat Noktası"
              >
                <Pin background="#059669" borderColor="#065F46" glyphColor="#FFFFFF" glyphText="B" />
              </AdvancedMarker>

              {selectedOrder.courierLocation && (
                <AdvancedMarker
                  position={{
                    lat: selectedOrder.courierLocation.geopoint.latitude,
                    lng: selectedOrder.courierLocation.geopoint.longitude,
                  }}
                  title={`Kurye: ${selectedOrder.courierName ?? 'Aktif Kurye'}`}
                >
                  <Pin
                    background="#0F172A"
                    borderColor="#334155"
                    glyphColor="#FFFFFF"
                    glyphText="K"
                  />
                </AdvancedMarker>
              )}

              <RoutePolylineLayer
                origin={{
                  lat: selectedOrder.pickup.geopoint.latitude,
                  lng: selectedOrder.pickup.geopoint.longitude,
                }}
                destination={{
                  lat: selectedOrder.dropoff.geopoint.latitude,
                  lng: selectedOrder.dropoff.geopoint.longitude,
                }}
              />
            </>
          )}
        </GoogleMap>
      </div>
    </div>
  );
};
