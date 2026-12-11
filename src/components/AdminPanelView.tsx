import React, { useEffect, useMemo, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import {
  Bike,
  Check,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  FileX2,
  Loader2,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatKm, formatTRY } from '../lib/pricing';
import {
  adminApproveCourier,
  adminRejectCourier,
  DEFAULT_ISTANBUL_CENTER,
  subscribeAllCouriersAdmin,
  subscribeAllOrdersAdmin,
} from '../services/firestoreService';
import {
  CourierProfile,
  getCourierDocuments,
  getEffectiveVerificationStatus,
  getPackageLabels,
  getRequiredCourierDocs,
  getStatusMeta,
  getVehicleLabels,
  getVerificationStatusMeta,
  OrderRecord,
  OrderStatus,
  VerificationStatus,
} from '../types/logistics';
import { DocumentPreviewModal } from './DocumentPreviewModal';

export const AdminPanelView: React.FC = () => {
  const { authReady, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);
  const statusMeta = getStatusMeta(lang);
  const verificationStatusMeta = getVerificationStatusMeta(lang);

  const [tab, setTab] = useState<'couriers' | 'orders' | 'fleet'>('couriers');
  const [kycFilter, setKycFilter] = useState<VerificationStatus>('under_review');
  const [selectedCourierUid, setSelectedCourierUid] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [couriers, setCouriers] = useState<CourierProfile[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Rejection dialog state
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Document viewer modal state
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    courier: CourierProfile;
  } | null>(null);

  useEffect(() => {
    if (!authReady || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsubCouriers = subscribeAllCouriersAdmin((list) => {
      setCouriers(list);
      setLoading(false);
    });
    const unsubOrders = subscribeAllOrdersAdmin((list) => {
      setOrders(list);
      setLoading(false);
    });
    return () => {
      unsubCouriers();
      unsubOrders();
    };
  }, [authReady, isAdmin]);

  const kycCounts = useMemo(() => {
    const counts: Record<VerificationStatus, number> = {
      under_review: 0,
      approved: 0,
      rejected: 0,
      pending: 0,
    };
    for (const c of couriers) {
      counts[getEffectiveVerificationStatus(c)] += 1;
    }
    return counts;
  }, [couriers]);

  const filteredCouriers = useMemo(
    () => couriers.filter((c) => getEffectiveVerificationStatus(c) === kycFilter),
    [couriers, kycFilter]
  );

  // Keep a valid selected courier whenever the filter or list updates
  useEffect(() => {
    if (filteredCouriers.length === 0) {
      setSelectedCourierUid(null);
      setShowRejectBox(false);
      return;
    }
    const stillExists = filteredCouriers.some((c) => c.uid === selectedCourierUid);
    if (!stillExists) {
      setSelectedCourierUid(filteredCouriers[0].uid);
      setShowRejectBox(false);
      setRejectionReason('');
    }
  }, [filteredCouriers, selectedCourierUid]);

  const selectedCourier = useMemo(
    () => filteredCouriers.find((c) => c.uid === selectedCourierUid) ?? null,
    [filteredCouriers, selectedCourierUid]
  );

  const metrics = useMemo(() => {
    const activeOrders = orders.filter(
      (o) =>
        o.status === 'searching' ||
        o.status === 'bidding' ||
        o.status === 'accepted' ||
        o.status === 'picked_up'
    ).length;
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + o.commission, 0);
    return {
      totalOrders: orders.length,
      activeOrders,
      deliveredRevenue,
      underReviewCouriers: kycCounts.under_review,
    };
  }, [orders, kycCounts]);

  const filteredOrders = useMemo(
    () => (statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter]
  );

  const handleApproveCourier = async (courier: CourierProfile) => {
    setBusyUid(courier.uid);
    setErrorMsg(null);
    setActionNotice(null);
    try {
      await adminApproveCourier(courier.uid);
      setShowRejectBox(false);
      setRejectionReason('');
      setActionNotice(
        lang === 'en'
          ? `${courier.fullName} was approved and notified that their courier account is now active.`
          : `${courier.fullName} onaylandı. Kurye hesabına "Hesabınız onaylandı, iş almaya başlayabilirsiniz!" bildirimi iletildi.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.adminApproveErr);
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmReject = async (courier: CourierProfile) => {
    setBusyUid(courier.uid);
    setErrorMsg(null);
    setActionNotice(null);
    try {
      await adminRejectCourier(courier.uid, rejectionReason);
      setShowRejectBox(false);
      setRejectionReason('');
      setActionNotice(
        lang === 'en'
          ? `${courier.fullName}'s application was rejected and the reason is now shown on the courier's screen.`
          : `${courier.fullName} başvurusu reddedildi ve ret sebebi kurye ekranına yansıtıldı.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.adminRejectErr);
    } finally {
      setBusyUid(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-10 bg-white border border-slate-200 rounded-xl space-y-3">
        <div className="flex items-center gap-2.5 text-amber-700 font-semibold">
          <ShieldAlert className="w-5 h-5" />
          {t.adminRequiredTitle}
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{t.adminRequiredDesc}</p>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">{t.adminHeading}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{t.adminSubheading}</p>
        </div>

        {/* Segmented Tab Controls */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(
            [
              { id: 'couriers', label: `${t.adminTabCouriers} (${couriers.length})` },
              { id: 'orders', label: `${t.adminTabOrders} (${orders.length})` },
              { id: 'fleet', label: t.adminTabFleet },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs text-slate-500">{t.kpiTotalOrders}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {metrics.totalOrders}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">{t.kpiActiveOps}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {metrics.activeOrders}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">{t.kpiPendingKyc}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {metrics.underReviewCouriers}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">{t.kpiCommission}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatTRY(metrics.deliveredRevenue, lang)}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {errorMsg}
        </div>
      )}

      {actionNotice && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {actionNotice}
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          {t.adminLoadingOps}
        </div>
      ) : tab === 'couriers' ? (
        <div className="space-y-4">
          {/* KYC Status Filter Sub-Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: 'under_review', label: t.kycFilterUnderReview },
                { key: 'approved', label: t.kycFilterApproved },
                { key: 'rejected', label: t.kycFilterRejected },
                { key: 'pending', label: t.kycFilterPending },
              ] as const
            ).map((f) => {
              const active = kycFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setKycFilter(f.key);
                    setShowRejectBox(false);
                    setErrorMsg(null);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {f.label}{' '}
                  <span className={`font-mono ml-1 ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                    ({kycCounts[f.key]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Responsive Master-Detail KYC Split View */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Application List */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 flex items-center justify-between">
                <span>{t.appListTitle}</span>
                <span className="font-mono text-slate-500">
                  {filteredCouriers.length} {t.recordsSuffix}
                </span>
              </div>

              {filteredCouriers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-1.5">
                  <div className="font-semibold text-slate-700">{t.noAppsInCategory}</div>
                  <div>{t.noAppsDemoHint}</div>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
                  {filteredCouriers.map((courier) => {
                    const selected = courier.uid === selectedCourier?.uid;
                    const cDocs = getCourierDocuments(courier);
                    const uploadedCount = Object.values(cDocs).filter(Boolean).length;
                    const status = getEffectiveVerificationStatus(courier);
                    const VehicleIcon = courier.vehicleType === 'moto' ? Bike : Truck;

                    return (
                      <button
                        key={courier.uid}
                        type="button"
                        onClick={() => {
                          setSelectedCourierUid(courier.uid);
                          setShowRejectBox(false);
                          setRejectionReason('');
                          setErrorMsg(null);
                        }}
                        className={`w-full text-left p-4 transition-colors flex items-start justify-between gap-3 ${
                          selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <VehicleIcon
                              className={`w-4 h-4 shrink-0 ${
                                selected ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            />
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {courier.fullName}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {vehicleLabels[courier.vehicleType]} ·{' '}
                            <span className="font-mono font-semibold text-slate-800">
                              {courier.plateNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {courier.phone || t.noPhoneListed}
                          </div>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <div
                            className={`text-[11px] font-semibold ${verificationStatusMeta[status].colorClass}`}
                          >
                            {verificationStatusMeta[status].label}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {uploadedCount}/4 {t.docsCountShort}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Selected Courier Detail & Document Inspection Panel */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              {!selectedCourier ? (
                <div className="p-10 text-center text-sm text-slate-500">{t.selectCourierHint}</div>
              ) : (
                (() => {
                  const status = getEffectiveVerificationStatus(selectedCourier);
                  const docs = getCourierDocuments(selectedCourier);
                  const specs = getRequiredCourierDocs(selectedCourier.vehicleType, lang);
                  const isBusy = busyUid === selectedCourier.uid;

                  return (
                    <div className="divide-y divide-slate-200">
                      {/* Courier Profile Header */}
                      <div className="p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <div className="text-xs font-semibold text-slate-500">
                              {vehicleLabels[selectedCourier.vehicleType]} {t.applicationSuffix}
                            </div>
                            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                              {selectedCourier.fullName}
                            </h2>
                            <div className="flex items-center gap-3 text-xs text-slate-600 mt-1 flex-wrap">
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                {selectedCourier.phone || t.noRegisteredPhone}
                              </span>
                              <span>·</span>
                              <span className="font-mono font-semibold text-slate-900">
                                {selectedCourier.plateNumber}
                              </span>
                              <span>·</span>
                              <span>{selectedCourier.licenseClass}</span>
                            </div>
                          </div>

                          <div className="text-left sm:text-right shrink-0">
                            <div
                              className={`text-xs font-bold ${verificationStatusMeta[status].colorClass}`}
                            >
                              {verificationStatusMeta[status].label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                              Ref: {selectedCourier.documentRef}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              GeoHash: {selectedCourier.location.geohash}
                            </div>
                          </div>
                        </div>

                        {status === 'rejected' && selectedCourier.rejectionReason && (
                          <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                            <strong>{t.lastRejectionReason}</strong>{' '}
                            {selectedCourier.rejectionReason}
                          </div>
                        )}
                      </div>

                      {/* Uploaded Documents Preview Grid */}
                      <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-bold text-slate-900">{t.uploadedKycDocs}</h3>
                          <span className="text-[11px] text-slate-500">{t.clickDocToZoom}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {specs.map((spec) => {
                            const url = docs[spec.key];
                            const hasDoc = Boolean(url);
                            const isRealImage =
                              hasDoc &&
                              !url.startsWith('demo://') &&
                              !url.toLowerCase().includes('.pdf');
                            const isRealPdf =
                              hasDoc &&
                              !url.startsWith('demo://') &&
                              url.toLowerCase().includes('.pdf');

                            return (
                              <div
                                key={spec.key}
                                className="border border-slate-200 rounded-lg p-3.5 flex flex-col justify-between gap-3 bg-slate-50/50"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="text-xs font-bold text-slate-900">
                                      {spec.title}
                                    </div>
                                    {hasDoc ? (
                                      <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                    ) : (
                                      <FileX2 className="w-4 h-4 text-slate-400 shrink-0" />
                                    )}
                                  </div>

                                  <div className="text-[11px] text-slate-500">
                                    {spec.required ? t.requiredShort : t.optionalShort} ·{' '}
                                    <span
                                      className={
                                        hasDoc ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                                      }
                                    >
                                      {hasDoc
                                        ? url.startsWith('demo://')
                                          ? t.demoDocReady
                                          : isRealPdf
                                          ? t.pdfUploaded
                                          : t.imageUploaded
                                        : t.notUploaded}
                                    </span>
                                  </div>

                                  {isRealImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDoc({
                                          title: spec.title,
                                          url,
                                          courier: selectedCourier,
                                        })
                                      }
                                      className="block w-full h-24 rounded-md overflow-hidden border border-slate-200 bg-white"
                                    >
                                      <img
                                        src={url}
                                        alt={`${selectedCourier.fullName} — ${spec.title}`}
                                        loading="lazy"
                                        decoding="async"
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  )}

                                  {isRealPdf && (
                                    <div className="h-16 rounded-md border border-slate-200 bg-white flex items-center justify-center gap-2 text-xs text-slate-600">
                                      <FileText className="w-4 h-4 text-red-600" />
                                      {t.pdfDocumentLabel}
                                    </div>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  disabled={!hasDoc}
                                  onClick={() =>
                                    setPreviewDoc({
                                      title: spec.title,
                                      url,
                                      courier: selectedCourier,
                                    })
                                  }
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white hover:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-400 text-slate-800 border border-slate-200 rounded-md transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  {hasDoc ? t.zoomInspectBtn : t.noFileBtn}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Admin Decision Footer: Approve / Reject with Reason */}
                      <div className="p-5 bg-slate-50/70 space-y-4">
                        {showRejectBox && (
                          <div className="bg-white border border-red-200 rounded-lg p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="rejection-reason"
                                className="text-xs font-bold text-red-900"
                              >
                                {t.enterRejectReasonLabel}
                              </label>
                              <button
                                type="button"
                                onClick={() => setShowRejectBox(false)}
                                className="text-slate-400 hover:text-slate-700"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {t.quickRejectReasons.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setRejectionReason(preset)}
                                  className="text-[11px] text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md transition-colors text-left"
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>

                            <textarea
                              id="rejection-reason"
                              rows={2}
                              maxLength={300}
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder={t.rejectReasonPlaceholder}
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                            />

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowRejectBox(false);
                                  setRejectionReason('');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                              >
                                {t.cancel}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy || rejectionReason.trim().length < 3}
                                onClick={() => void handleConfirmReject(selectedCourier)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 hover:bg-red-800 disabled:bg-slate-300 text-white rounded-lg transition-colors"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <X className="w-3.5 h-3.5" />
                                )}
                                {t.confirmRejectBtn}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                          <div className="text-xs text-slate-500">
                            {t.approveHintPrefix} <code className="font-mono">isVerified: true</code>{' '}
                            {t.approveHintSuffix}
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShowRejectBox((prev) => !prev)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-red-700 hover:bg-red-800 disabled:bg-slate-300 text-white rounded-lg transition-colors whitespace-nowrap"
                            >
                              <X className="w-4 h-4" />
                              {t.rejectBtn}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy || status === 'approved'}
                              onClick={() => void handleApproveCourier(selectedCourier)}
                              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-lg transition-colors whitespace-nowrap"
                            >
                              {isBusy ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                              {status === 'approved' ? t.approvedBtn : t.approveBtn}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      ) : tab === 'orders' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: 'all', label: t.orderFilterAll },
                { key: 'searching', label: t.orderFilterSearching },
                { key: 'bidding', label: t.orderFilterBidding },
                { key: 'accepted', label: t.stepAccepted },
                { key: 'picked_up', label: t.stepPickedUp },
                { key: 'delivered', label: t.stepDelivered },
                { key: 'cancelled', label: t.orderFilterCancelled },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  statusFilter === f.key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">{t.thOrder}</th>
                    <th className="py-3 px-4">{t.thCustomerCourier}</th>
                    <th className="py-3 px-4">{t.thRoute}</th>
                    <th className="py-3 px-4 text-right">{t.thDistance}</th>
                    <th className="py-3 px-4 text-right">{t.thAmountCommission}</th>
                    <th className="py-3 px-4">{t.thStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-slate-500">
                        {t.noOrdersInFilter}
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr key={order.orderId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                          #{order.orderId.slice(0, 8).toUpperCase()}
                          <div className="text-[11px] text-slate-400">
                            {packageLabels[order.packageType].title}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{order.customerName}</div>
                          <div className="text-slate-500">
                            {order.courierName
                              ? `${order.courierName} (${order.courierPlate})`
                              : t.unassignedLabel}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="truncate text-slate-700">{order.pickup.address}</div>
                          <div className="truncate text-slate-400">→ {order.dropoff.address}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatKm(order.distanceKm, lang)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatTRY(order.price, lang)}
                          </div>
                          <div className="text-emerald-700">
                            +{formatTRY(order.commission, lang)}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`font-semibold ${statusMeta[order.status].colorClass}`}>
                            {statusMeta[order.status].label}
                          </span>
                          <div className="font-mono text-[11px] text-slate-400">
                            PIN: {order.deliveryPin}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-2 font-medium text-slate-900">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              {t.fleetMapTitle}
            </span>
            <span>{t.fleetMapLegend}</span>
          </div>
          <div className="h-[540px] w-full">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={
                couriers[0]
                  ? {
                      lat: couriers[0].location.geopoint.latitude,
                      lng: couriers[0].location.geopoint.longitude,
                    }
                  : DEFAULT_ISTANBUL_CENTER
              }
              defaultZoom={12}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              className="w-full h-full"
            >
              {couriers.map((c) => (
                <AdvancedMarker
                  key={c.uid}
                  position={{
                    lat: c.location.geopoint.latitude,
                    lng: c.location.geopoint.longitude,
                  }}
                  title={`${c.fullName} · ${c.plateNumber} (${
                    c.isOnline ? t.onlineStatus : t.offlineStatus
                  })`}
                >
                  <Pin
                    background={c.isOnline ? '#0F172A' : '#64748B'}
                    borderColor="#1E293B"
                    glyphColor="#FFFFFF"
                    glyphText={c.vehicleType === 'moto' ? 'M' : 'V'}
                  />
                </AdvancedMarker>
              ))}

              {orders
                .filter((o) => o.status !== 'delivered' && o.status !== 'cancelled')
                .map((o) => (
                  <AdvancedMarker
                    key={o.orderId}
                    position={{
                      lat: o.pickup.geopoint.latitude,
                      lng: o.pickup.geopoint.longitude,
                    }}
                    title={`#${o.orderId.slice(0, 6)} · ${statusMeta[o.status].label}`}
                  >
                    <Pin
                      background={o.status === 'searching' ? '#D97706' : '#1D4ED8'}
                      borderColor="#1E3A8A"
                      glyphColor="#FFFFFF"
                      glyphText="S"
                    />
                  </AdvancedMarker>
                ))}
            </GoogleMap>
          </div>
        </div>
      )}

      {/* Zoomable Document Preview Modal */}
      <DocumentPreviewModal
        isOpen={Boolean(previewDoc)}
        title={previewDoc?.title ?? ''}
        url={previewDoc?.url ?? ''}
        courierMeta={
          previewDoc
            ? {
                fullName: previewDoc.courier.fullName,
                plateNumber: previewDoc.courier.plateNumber,
                licenseClass: previewDoc.courier.licenseClass,
                documentRef: previewDoc.courier.documentRef,
                vehicleType: previewDoc.courier.vehicleType,
              }
            : undefined
        }
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
};
