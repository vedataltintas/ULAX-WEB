import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileUp,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ULAX_LINKS } from '../lib/siteConfig';
import {
  saveCourierDocumentUrl,
  submitCourierDocumentsForReview,
} from '../services/firestoreService';
import { takeOrPickPhoto } from '../services/nativeService';
import { uploadCourierDocumentToStorage } from '../services/storageService';
import {
  CourierDocumentKey,
  CourierProfile,
  getCourierDocuments,
  getEffectiveVerificationStatus,
  getRequiredCourierDocs,
  getVehicleLabels,
  getVerificationStatusMeta,
} from '../types/logistics';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface CourierKycViewProps {
  courier: CourierProfile;
  isAdmin: boolean;
  onGoToAdmin?: () => void;
}

const DEMO_DOC_SLUGS: Record<CourierDocumentKey, string> = {
  driverLicenseUrl: 'driver-license',
  vehicleRegistrationUrl: 'vehicle-registration',
  criminalRecordUrl: 'criminal-record',
  commercialCertificateUrl: 'commercial-cert',
};

export const CourierKycView: React.FC<CourierKycViewProps> = ({
  courier,
  isAdmin,
  onGoToAdmin,
}) => {
  const { lang, t } = useLanguage();
  const [uploadingKey, setUploadingKey] = useState<CourierDocumentKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  const vehicleLabels = getVehicleLabels(lang);
  const verificationMetaMap = getVerificationStatusMeta(lang);

  const verificationStatus = getEffectiveVerificationStatus(courier);
  const docs = useMemo(() => getCourierDocuments(courier), [courier]);
  const specs = useMemo(
    () => getRequiredCourierDocs(courier.vehicleType, lang),
    [courier.vehicleType, lang]
  );

  const requiredSpecs = useMemo(() => specs.filter((s) => s.required), [specs]);
  const uploadedRequiredCount = useMemo(
    () => requiredSpecs.filter((s) => Boolean(docs[s.key])).length,
    [requiredSpecs, docs]
  );
  const allRequiredUploaded = uploadedRequiredCount === requiredSpecs.length;
  const isUnderReview = verificationStatus === 'under_review';
  const isRejected = verificationStatus === 'rejected';

  const handlePickAndUpload = async (docKey: CourierDocumentKey, accept: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    let picked;
    try {
      picked = await takeOrPickPhoto({ accept });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.kycCameraErr);
      return;
    }

    if (!picked) return;

    setUploadingKey(docKey);
    try {
      const uploaded = await uploadCourierDocumentToStorage(courier.uid, docKey, picked.file);
      await saveCourierDocumentUrl(courier, docKey, uploaded.downloadUrl);
      const kb = Math.max(1, Math.round(uploaded.sizeBytes / 1024));
      setSuccessMsg(
        lang === 'en'
          ? `Document compressed and uploaded to Firebase Storage (${kb} KB).`
          : `Belge sıkıştırılıp Firebase Storage'a yüklendi (${kb} KB).`
      );
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : t.kycUploadErr;
      if (
        rawMessage.includes('storage/') ||
        rawMessage.toLowerCase().includes('storage') ||
        rawMessage.toLowerCase().includes('cors') ||
        rawMessage.toLowerCase().includes('network')
      ) {
        setStorageUnavailable(true);
        setErrorMsg(t.kycStorageUnavailableMsg);
      } else {
        setErrorMsg(rawMessage);
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const handleAttachDemoDoc = async (docKey: CourierDocumentKey) => {
    setUploadingKey(docKey);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const demoUrl = `demo://${DEMO_DOC_SLUGS[docKey]}/${courier.uid}`;
      await saveCourierDocumentUrl(courier, docKey, demoUrl);
      setSuccessMsg(t.kycDemoAttachedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.kycDemoAttachErr);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSubmitForReview = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await submitCourierDocumentsForReview(courier);
      setSuccessMsg(t.kycSubmittedMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.kycSubmitErr);
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = verificationMetaMap[verificationStatus];

  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      {/* Header Summary Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              {t.kycKicker} · {vehicleLabels[courier.vehicleType]}
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">{t.kycHeading}</h1>
            <p className="text-sm text-slate-600">{t.kycSubheading}</p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-[11px] text-slate-500">{t.kycStatusLabel}</div>
            <div className={`text-sm font-bold mt-0.5 ${statusMeta.colorClass}`}>
              {statusMeta.label}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
              {uploadedRequiredCount} / {requiredSpecs.length} {t.kycRequiredDocsCount}
            </div>
          </div>
        </div>

        {/* Courier Identity Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500 block">{t.kycCourierCol}</span>
            <span className="font-semibold text-slate-900">{courier.fullName}</span>
          </div>
          <div>
            <span className="text-slate-500 block">{t.kycPlateCol}</span>
            <span className="font-mono font-semibold text-slate-900">{courier.plateNumber}</span>
          </div>
          <div>
            <span className="text-slate-500 block">{t.kycLicenseCol}</span>
            <span className="font-semibold text-slate-900">{courier.licenseClass}</span>
          </div>
          <div>
            <span className="text-slate-500 block">{t.kycDocRefCol}</span>
            <span className="font-mono text-slate-900">{courier.documentRef}</span>
          </div>
        </div>

        {/* Status-Specific Banners */}
        {isUnderReview && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-amber-900">{t.kycUnderReviewTitle}</div>
              <p className="text-xs text-amber-800 leading-relaxed">{t.kycUnderReviewDesc}</p>
            </div>
          </div>
        )}

        {isRejected && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-red-900">{t.kycRejectedTitle}</div>
              <p className="text-xs text-red-800 leading-relaxed">
                <strong>{t.kycRejectionReasonLabel}</strong>{' '}
                {courier.rejectionReason || t.kycRejectionFallback}
              </p>
              <p className="text-xs text-red-700">{t.kycRejectionActionHint}</p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Document Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {specs.map((spec) => {
          const url = docs[spec.key];
          const hasDoc = Boolean(url);
          const isUploading = uploadingKey === spec.key;

          return (
            <div
              key={spec.key}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <h2 className="text-sm font-bold text-slate-900">{spec.title}</h2>
                    <div className="text-[11px] font-medium text-slate-500">
                      {spec.required ? t.kycRequiredBadge : t.kycOptionalBadge} ·{' '}
                      <span className={hasDoc ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                        {hasDoc ? t.kycUploadedBadge : t.kycPendingBadge}
                      </span>
                    </div>
                  </div>
                  {hasDoc ? (
                    <FileCheck2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ) : (
                    <FileUp className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{spec.description}</p>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={isUploading || isUnderReview}
                    onClick={() => void handlePickAndUpload(spec.key, spec.accept)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {t.kycUploading}
                      </>
                    ) : (
                      <>
                        <FileUp className="w-3.5 h-3.5" />
                        {hasDoc ? t.kycReupload : t.kycUploadBtn}
                      </>
                    )}
                  </button>

                  {hasDoc && (
                    <button
                      type="button"
                      onClick={() => setPreviewDoc({ title: spec.title, url })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t.kycPreviewBtn}
                    </button>
                  )}
                </div>

                {(storageUnavailable || isAdmin || import.meta.env.DEV) && !isUnderReview && (
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => void handleAttachDemoDoc(spec.key)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors"
                  >
                    <Sparkles className="w-3 h-3" />
                    {t.kycAttachDemoBtn}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Submission Footer */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-sm font-bold text-slate-900">
            {isUnderReview
              ? t.kycFooterUnderReview
              : allRequiredUploaded
                ? t.kycFooterReady
                : `${requiredSpecs.length - uploadedRequiredCount} ${t.kycFooterMissingSuffix}`}
          </div>
          <p className="text-xs text-slate-500">
            {t.kycStorageNotePrefix}{' '}
            <code className="font-mono text-[11px]">courier_docs/{courier.uid.slice(0, 8)}...</code>{' '}
            {t.kycStorageNoteSuffix}{' '}
            <a
              href={ULAX_LINKS.courierAgreement}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              {t.courierAgreement}
            </a>
            {' · '}
            <a
              href={ULAX_LINKS.kvkk}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              {t.kvkk}
            </a>
            {' · '}
            <a
              href={ULAX_LINKS.support}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              {t.support}
            </a>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {isAdmin && onGoToAdmin && (
            <button
              type="button"
              onClick={onGoToAdmin}
              className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              {t.kycOpenAdminBtn}
            </button>
          )}

          <button
            type="button"
            disabled={!allRequiredUploaded || isUnderReview || submitting}
            onClick={() => void handleSubmitForReview()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.submitting}
              </>
            ) : isUnderReview ? (
              t.kycAwaitingApprovalBtn
            ) : (
              <>
                <Send className="w-4 h-4" />
                {t.kycSubmitBtn}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Zoomable Document Preview Modal */}
      <DocumentPreviewModal
        isOpen={Boolean(previewDoc)}
        title={previewDoc?.title ?? ''}
        url={previewDoc?.url ?? ''}
        courierMeta={{
          fullName: courier.fullName,
          plateNumber: courier.plateNumber,
          licenseClass: courier.licenseClass,
          documentRef: courier.documentRef,
          vehicleType: courier.vehicleType,
        }}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
};
