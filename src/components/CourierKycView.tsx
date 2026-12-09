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
  VEHICLE_LABELS,
  VERIFICATION_STATUS_META,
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
  const [uploadingKey, setUploadingKey] = useState<CourierDocumentKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  const verificationStatus = getEffectiveVerificationStatus(courier);
  const docs = useMemo(() => getCourierDocuments(courier), [courier]);
  const specs = useMemo(() => getRequiredCourierDocs(courier.vehicleType), [courier.vehicleType]);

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
      setErrorMsg(
        err instanceof Error ? err.message : 'Kamera veya dosya seçici açılamadı.'
      );
      return;
    }

    if (!picked) return;

    setUploadingKey(docKey);
    try {
      const uploaded = await uploadCourierDocumentToStorage(courier.uid, docKey, picked.file);
      await saveCourierDocumentUrl(courier, docKey, uploaded.downloadUrl);
      setSuccessMsg(
        `Belge sıkıştırılıp Firebase Storage'a yüklendi (${Math.max(
          1,
          Math.round(uploaded.sizeBytes / 1024)
        )} KB).`
      );
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : 'Belge yüklenemedi.';
      if (
        rawMessage.includes('storage/') ||
        rawMessage.toLowerCase().includes('storage') ||
        rawMessage.toLowerCase().includes('cors') ||
        rawMessage.toLowerCase().includes('network')
      ) {
        setStorageUnavailable(true);
        setErrorMsg(
          'Firebase Storage yüklemesi tamamlanamadı (Storage paketi etkinleştirilmemiş veya yetki kuralları dağıtılmamış olabilir). İsterseniz aşağıdaki "Test Belgesi Ekle (Demo)" düğmesiyle KYC onay akışını hemen test edebilirsiniz.'
        );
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
      setSuccessMsg('Örnek test belgesi KYC başvurunuza eklendi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Örnek belge eklenemedi.');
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
      setSuccessMsg('Belgeleriniz incelemeye gönderildi. Admin onayı sonrası bildirim alacaksınız.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Başvuru onaya gönderilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = VERIFICATION_STATUS_META[verificationStatus];

  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      {/* Header Summary Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-500">
              ULAX Kurye Evrak Doğrulama (KYC) · {VEHICLE_LABELS[courier.vehicleType]}
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Evrak Yükleme ve Hesap Doğrulama
            </h1>
            <p className="text-sm text-slate-600">
              Sipariş havuzuna erişmek için araç tipinize uygun zorunlu belgeleri yükleyip yönetici
              onayına gönderin.
            </p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-[11px] text-slate-500">Başvuru Durumu</div>
            <div className={`text-sm font-bold mt-0.5 ${statusMeta.colorClass}`}>
              {statusMeta.label}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
              {uploadedRequiredCount} / {requiredSpecs.length} zorunlu belge
            </div>
          </div>
        </div>

        {/* Courier Identity Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500 block">Kurye</span>
            <span className="font-semibold text-slate-900">{courier.fullName}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Plaka</span>
            <span className="font-mono font-semibold text-slate-900">{courier.plateNumber}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Ehliyet Sınıfı</span>
            <span className="font-semibold text-slate-900">{courier.licenseClass}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Belge Referans</span>
            <span className="font-mono text-slate-900">{courier.documentRef}</span>
          </div>
        </div>

        {/* Status-Specific Banners */}
        {isUnderReview && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-amber-900">
                Belgeleriniz inceleniyor, onaylandığında bildirim alacaksınız
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Operasyon ekibimiz yüklediğiniz evrakları kontrol ediyor. Onay tamamlandığında
                sipariş havuzu otomatik olarak açılacaktır.
              </p>
            </div>
          </div>
        )}

        {isRejected && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-bold text-red-900">Evrak Başvurunuz Reddedildi</div>
              <p className="text-xs text-red-800 leading-relaxed">
                <strong>Ret Sebebi:</strong>{' '}
                {courier.rejectionReason ||
                  'Belgelerinizde eksiklik veya okunurluk sorunu tespit edildi.'}
              </p>
              <p className="text-xs text-red-700">
                Lütfen ilgili belgeyi aşağıdaki kartlardan yeniden yükleyip tekrar onaya gönderin.
              </p>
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
                      {spec.required ? 'Zorunlu Belge' : 'Opsiyonel Belge'} ·{' '}
                      <span className={hasDoc ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                        {hasDoc ? 'Yüklendi' : 'Bekleniyor'}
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
                        Yükleniyor...
                      </>
                    ) : (
                      <>
                        <FileUp className="w-3.5 h-3.5" />
                        {hasDoc ? 'Tekrar Yükle' : 'Fotoğraf Çek / Dosya Seç'}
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
                      Önizle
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
                    Test Belgesi Ekle (Demo)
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
              ? 'Başvurunuz Yönetici İncelemesinde'
              : allRequiredUploaded
              ? 'Tüm zorunlu belgeler hazır'
              : `${requiredSpecs.length - uploadedRequiredCount} zorunlu belge daha yüklenmeli`}
          </div>
          <p className="text-xs text-slate-500">
            Yüklenen görseller cihazda sıkıştırılır ve yalnızca size özel{' '}
            <code className="font-mono text-[11px]">courier_docs/{courier.uid.slice(0, 8)}...</code>{' '}
            klasöründe saklanır.{' '}
            <a
              href={ULAX_LINKS.courierAgreement}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              Kurye Sözleşmesi
            </a>
            {' · '}
            <a
              href={ULAX_LINKS.kvkk}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              KVKK
            </a>
            {' · '}
            <a
              href={ULAX_LINKS.support}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              Destek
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
              Admin Onay Panelini Aç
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
                Gönderiliyor...
              </>
            ) : isUnderReview ? (
              'Onay Bekleniyor'
            ) : (
              <>
                <Send className="w-4 h-4" />
                Onaya Gönder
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
