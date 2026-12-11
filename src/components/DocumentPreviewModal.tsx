import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  FileText,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Language } from '../lib/i18n';
import { getVehicleLabels, VehicleType } from '../types/logistics';

export interface DocumentPreviewMeta {
  fullName: string;
  plateNumber: string;
  licenseClass: string;
  documentRef: string;
  vehicleType: VehicleType;
}

interface DocumentPreviewModalProps {
  isOpen: boolean;
  title: string;
  url: string;
  courierMeta?: DocumentPreviewMeta;
  onClose: () => void;
}

function isPdfUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.endsWith('.pdf') || lower.includes('.pdf?');
}

function DemoOfficialDocumentSvg({
  url,
  meta,
  lang,
}: {
  url: string;
  meta?: DocumentPreviewMeta;
  lang: Language;
}) {
  const name = (meta?.fullName || 'ULAX KURYE').toUpperCase();
  const plate = (meta?.plateNumber || '16 ULA 101').toUpperCase();
  const license = (meta?.licenseClass || 'A2').toUpperCase();
  const docRef = (meta?.documentRef || 'ULX-2026-0001').toUpperCase();
  const vehicleLabels = getVehicleLabels(lang);
  const vehicle = meta ? vehicleLabels[meta.vehicleType] : vehicleLabels.moto;

  if (url.startsWith('demo://driver-license/')) {
    return (
      <svg
        viewBox="0 0 640 400"
        className="w-[620px] max-w-full h-auto rounded-xl border border-slate-300 shadow-sm bg-white"
        role="img"
        aria-label="Sürücü Belgesi Önizleme"
      >
        <defs>
          <linearGradient id="trCardBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="50%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#FDF2F8" />
          </linearGradient>
        </defs>
        <rect width="640" height="400" rx="18" fill="url(#trCardBg)" />
        <rect x="0" y="0" width="640" height="66" rx="18" fill="#1E3A8A" />
        <rect x="0" y="48" width="640" height="18" fill="#1E3A8A" />
        <text x="28" y="34" fill="#FFFFFF" fontSize="14" fontWeight="700" fontFamily="sans-serif">
          TÜRKİYE CUMHURİYETİ · SÜRÜCÜ BELGESİ
        </text>
        <text x="28" y="54" fill="#BFDBFE" fontSize="11" fontFamily="monospace">
          REPUBLIC OF TURKEY · DRIVING LICENCE (DEMO ÖNİZLEME)
        </text>
        <rect x="556" y="16" width="56" height="34" rx="6" fill="#DC2626" />
        <text x="584" y="38" fill="#FFFFFF" fontSize="14" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
          TR
        </text>

        {/* Photo placeholder */}
        <rect x="32" y="96" width="136" height="172" rx="10" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
        <circle cx="100" cy="156" r="30" fill="#94A3B8" />
        <path d="M56 244 C56 210 144 210 144 244" fill="#94A3B8" />

        {/* Details */}
        <text x="196" y="114" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          1-2. AD SOYAD
        </text>
        <text x="196" y="138" fill="#0F172A" fontSize="20" fontWeight="700" fontFamily="sans-serif">
          {name}
        </text>

        <text x="196" y="176" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          4d. BELGE REFERANS NO
        </text>
        <text x="196" y="198" fill="#0F172A" fontSize="16" fontWeight="700" fontFamily="monospace">
          {docRef}
        </text>

        <text x="196" y="236" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          9. YETKİLİ SINIFLAR
        </text>
        <rect x="196" y="246" width="150" height="34" rx="6" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1" />
        <text x="210" y="268" fill="#1E3A8A" fontSize="15" fontWeight="700" fontFamily="monospace">
          {license}
        </text>

        <text x="380" y="236" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          GEÇERLİLİK
        </text>
        <text x="380" y="266" fill="#0F172A" fontSize="15" fontWeight="700" fontFamily="monospace">
          12.05.2031
        </text>

        {/* Bottom strip */}
        <line x1="32" y1="306" x2="608" y2="306" stroke="#CBD5E1" strokeWidth="1" />
        <text x="32" y="334" fill="#475569" fontSize="12" fontFamily="monospace">
          ARAÇ TİPİ: {vehicle.toUpperCase()} · PLAKA: {plate}
        </text>
        <text x="32" y="362" fill="#059669" fontSize="12" fontWeight="700" fontFamily="sans-serif">
          ULAX KYC ÖRNEK BELGE DOĞRULAMA GÖRÜNTÜSÜ
        </text>
      </svg>
    );
  }

  if (url.startsWith('demo://vehicle-registration/')) {
    return (
      <svg
        viewBox="0 0 640 420"
        className="w-[620px] max-w-full h-auto rounded-xl border border-slate-300 shadow-sm bg-white"
        role="img"
        aria-label="Araç Ruhsatı Önizleme"
      >
        <rect width="640" height="420" rx="16" fill="#FEFCE8" />
        <rect x="0" y="0" width="640" height="62" rx="16" fill="#0F172A" />
        <rect x="0" y="44" width="640" height="18" fill="#0F172A" />
        <text x="28" y="36" fill="#FFFFFF" fontSize="15" fontWeight="700" fontFamily="sans-serif">
          ARAÇ TESCİL BELGESİ (RUHSAT) — DEMO ÖNİZLEME
        </text>

        <rect x="28" y="88" width="220" height="58" rx="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
        <rect x="28" y="88" width="38" height="58" rx="6" fill="#1D4ED8" />
        <text x="47" y="123" fill="#FFFFFF" fontSize="14" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
          TR
        </text>
        <text x="155" y="125" fill="#0F172A" fontSize="22" fontWeight="700" textAnchor="middle" fontFamily="monospace">
          {plate}
        </text>

        <text x="280" y="106" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          TESCİL SAHİBİ
        </text>
        <text x="280" y="130" fill="#0F172A" fontSize="18" fontWeight="700" fontFamily="sans-serif">
          {name}
        </text>

        <line x1="28" y1="170" x2="612" y2="170" stroke="#E2E8F0" strokeWidth="1.5" />

        <text x="28" y="204" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          ARAÇ CİNSİ / SINIFI
        </text>
        <text x="28" y="228" fill="#0F172A" fontSize="16" fontWeight="700" fontFamily="sans-serif">
          {vehicle} ({meta?.vehicleType === 'panel_van' ? 'N1 TİCARİ KAMYONET' : 'L3 MOTOSİKLET'})
        </text>

        <text x="28" y="272" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          BELGE SERİ / REFERANS NO
        </text>
        <text x="28" y="296" fill="#0F172A" fontSize="16" fontWeight="700" fontFamily="monospace">
          {docRef}
        </text>

        <text x="350" y="272" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          MUAYENE GEÇERLİLİK
        </text>
        <text x="350" y="296" fill="#059669" fontSize="16" fontWeight="700" fontFamily="monospace">
          18.11.2027 (GEÇERLİ)
        </text>

        <rect x="28" y="336" width="584" height="54" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        <text x="44" y="368" fill="#334155" fontSize="12" fontFamily="monospace">
          ŞASİ DOĞRULAMA: TR-ULX-{plate.replace(/\s+/g, '')}-2026 · MUAYENE AKTİF
        </text>
      </svg>
    );
  }

  if (url.startsWith('demo://criminal-record/')) {
    return (
      <svg
        viewBox="0 0 600 460"
        className="w-[580px] max-w-full h-auto rounded-xl border border-slate-300 shadow-sm bg-white"
        role="img"
        aria-label="Adli Sicil Kaydı Önizleme"
      >
        <rect width="600" height="460" rx="14" fill="#FFFFFF" />
        <rect x="0" y="0" width="600" height="72" rx="14" fill="#B91C1C" />
        <rect x="0" y="54" width="600" height="18" fill="#B91C1C" />
        <text x="300" y="32" fill="#FFFFFF" fontSize="15" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">
          T.C. ADALET BAKANLIĞI · ADLİ SİCİL KAYDI SORGULAMA
        </text>
        <text x="300" y="54" fill="#FECACA" fontSize="11" textAnchor="middle" fontFamily="monospace">
          e-DEVLET KAPISI BARKODLU BELGE (DEMO ÖNİZLEME)
        </text>

        <text x="36" y="114" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          AD SOYAD
        </text>
        <text x="36" y="138" fill="#0F172A" fontSize="18" fontWeight="700" fontFamily="sans-serif">
          {name}
        </text>

        <text x="36" y="176" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
          BELGE DOĞRULAMA KODU
        </text>
        <text x="36" y="198" fill="#0F172A" fontSize="15" fontWeight="700" fontFamily="monospace">
          EDV-{docRef}
        </text>

        <rect x="36" y="232" width="528" height="96" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" />
        <text x="56" y="268" fill="#065F46" fontSize="14" fontWeight="700" fontFamily="sans-serif">
          SONUÇ: YUKARIDA KİMLİK BİLGİLERİ BULUNAN KİŞİNİN
        </text>
        <text x="56" y="294" fill="#065F46" fontSize="15" fontWeight="700" fontFamily="sans-serif">
          ADLİ SİCİL KAYDI VE ADLİ SİCİL ARŞİV KAYDI YOKTUR.
        </text>

        {/* Barcode illustration */}
        <g transform="translate(36, 358)">
          {Array.from({ length: 44 }).map((_, i) => (
            <rect
              key={i}
              x={i * 7}
              y={0}
              width={i % 3 === 0 ? 4 : 2}
              height={46}
              fill="#0F172A"
            />
          ))}
        </g>
        <text x="36" y="424" fill="#475569" fontSize="11" fontFamily="monospace">
          BARKOD: 9016-ULAX-{docRef} · TARİH: 2026
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 640 420"
      className="w-[620px] max-w-full h-auto rounded-xl border border-slate-300 shadow-sm bg-white"
      role="img"
      aria-label="P1/K1 Yetki Belgesi ve Vergi Levhası Önizleme"
    >
      <rect width="640" height="420" rx="16" fill="#F8FAFC" />
      <rect x="0" y="0" width="640" height="68" rx="16" fill="#1D4ED8" />
      <rect x="0" y="50" width="640" height="18" fill="#1D4ED8" />
      <text x="28" y="34" fill="#FFFFFF" fontSize="15" fontWeight="700" fontFamily="sans-serif">
        {meta?.vehicleType === 'panel_van'
          ? 'K1 TİCARİ TAŞIMACILIK YETKİ BELGESİ / VERGİ LEVHASI'
          : 'P1 DAĞITIM YETKİ BELGESİ / VERGİ LEVHASI'}
      </text>
      <text x="28" y="54" fill="#BFDBFE" fontSize="11" fontFamily="monospace">
        ULAX KURYE DOĞRULAMA ÖRNEK BELGESİ
      </text>

      <text x="32" y="114" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
        MÜKELLEF / YETKİ BELGESİ SAHİBİ
      </text>
      <text x="32" y="140" fill="#0F172A" fontSize="20" fontWeight="700" fontFamily="sans-serif">
        {name}
      </text>

      <text x="32" y="188" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
        BELGE NUMARASI
      </text>
      <text x="32" y="214" fill="#1D4ED8" fontSize="18" fontWeight="700" fontFamily="monospace">
        {docRef}
      </text>

      <text x="340" y="188" fill="#64748B" fontSize="11" fontWeight="600" fontFamily="sans-serif">
        KAYITLI ARAÇ PLAKASI
      </text>
      <text x="340" y="214" fill="#0F172A" fontSize="18" fontWeight="700" fontFamily="monospace">
        {plate}
      </text>

      <rect x="32" y="256" width="576" height="84" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <text x="52" y="290" fill="#334155" fontSize="13" fontWeight="600" fontFamily="sans-serif">
        FAALİYET ALANI: ŞEHİR İÇİ KARGO VE KURYE TAŞIMACILIĞI ({vehicle.toUpperCase()})
      </text>
      <text x="52" y="318" fill="#059669" fontSize="13" fontWeight="700" fontFamily="monospace">
        DURUM: AKTİF · TAŞIT KARTI EŞLEŞTİRİLDİ
      </text>
    </svg>
  );
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  title,
  url,
  courierMeta,
  onClose,
}) => {
  const { lang, t } = useLanguage();
  const [zoom, setZoom] = useState(1);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setZoom(1);
    setImgError(false);
  }, [url, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDemo = url.startsWith('demo://');
  const isPdf = !isDemo && isPdfUrl(url);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">{title}</h2>
            {courierMeta && (
              <p className="text-xs text-slate-500 truncate">
                {courierMeta.fullName} ·{' '}
                <span className="font-mono">{courierMeta.plateNumber}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isPdf && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  title={t.docZoomOut}
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-700 w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  title={t.docZoomIn}
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title={t.docResetZoom}
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}

            {!isDemo && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md transition-colors ml-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {t.open}
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Document Viewport */}
        <div className="flex-1 overflow-auto bg-slate-100 p-6 flex items-center justify-center min-h-[380px]">
          {isDemo ? (
            <div
              className="transition-transform origin-center"
              style={{ transform: `scale(${zoom})` }}
            >
              <DemoOfficialDocumentSvg url={url} meta={courierMeta} lang={lang} />
            </div>
          ) : isPdf ? (
            <div className="w-full space-y-3">
              <iframe
                src={url}
                title={title}
                className="w-full h-[64vh] bg-white border border-slate-200 rounded-lg"
              />
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-slate-500" />
                  {t.docPdfOpened}
                </span>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-blue-700 hover:underline"
                >
                  {t.docPdfDownload}
                </a>
              </div>
            </div>
          ) : imgError ? (
            <div className="text-center space-y-2 max-w-sm">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-800">{t.docPreviewFailed}</div>
              <p className="text-xs text-slate-500">{t.docPreviewFailedHint}</p>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {t.docOpenBtn}
              </a>
            </div>
          ) : (
            <div
              className="transition-transform origin-center"
              style={{ transform: `scale(${zoom})` }}
            >
              <img
                src={url}
                alt={title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="max-h-[68vh] w-auto rounded-lg border border-slate-300 bg-white shadow-sm"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
