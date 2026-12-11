import React, { useState } from 'react';
import {
  ArrowRight,
  Bike,
  ChevronDown,
  Clock,
  FileText,
  MapPin,
  Moon,
  Package,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatTRY, TARIFFS } from '../lib/pricing';
import {
  SEO_CITY_HUBS,
  SEO_FAQ_ITEMS,
  SEO_SERVICE_CATEGORIES,
  SeoCityHub,
  SeoServiceCategory,
} from '../lib/seoConfig';
import { ULAX_CONTACT, ULAX_LINKS } from '../lib/siteConfig';

export interface ActiveSeoSelection {
  kind: 'service' | 'city';
  id: string;
  slug: string;
  title: string;
  description: string;
  label: string;
}

interface SeoLandingSectionsProps {
  activeSelection: ActiveSeoSelection | null;
  onSelectSeoFocus: (selection: ActiveSeoSelection) => void;
  onStartQuickOrder: () => void;
}

const ServicePhotoCard: React.FC<{
  service: SeoServiceCategory;
  isEn: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onQuickOrder: () => void;
}> = ({ service, isEn, isSelected, onSelect, onQuickOrder }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const title = isEn ? service.titleEn : service.titleTr;
  const shortDesc = isEn ? service.shortDescEn : service.shortDescTr;
  const detail = isEn ? service.detailEn : service.detailTr;
  const vehicleLabel = isEn ? service.vehicleLabelEn : service.vehicleLabelTr;
  const eta = isEn ? service.etaEn : service.etaTr;
  const capacity = isEn ? service.capacityEn : service.capacityTr;
  const altText = isEn ? service.imageAltEn || title : service.imageAltTr || title;
  const isVan = service.id === 'panelvan-kurye';
  const minFare = isVan ? TARIFFS.pallet.minTotal : TARIFFS.envelope.minTotal;

  return (
    <article
      className={`bg-white rounded-xl border overflow-hidden flex flex-col transition-colors ${
        isSelected ? 'border-blue-700' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
        {service.image && !imgFailed ? (
          <img
            src={service.image}
            alt={altText}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center gap-2 p-6 text-slate-600">
            {isVan ? <Truck className="w-8 h-8 text-blue-700" /> : <Bike className="w-8 h-8 text-blue-700" />}
            <span className="text-sm font-semibold text-slate-800">{title}</span>
          </div>
        )}
      </div>

      <div className="p-6 flex-1 flex flex-col space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{vehicleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{eta}</span>
            <span aria-hidden="true">·</span>
            <span>{capacity}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 tracking-tight">{title}</h3>
          <p className="text-sm text-slate-600 leading-relaxed">{shortDesc}</p>
          <p className="text-xs text-slate-500 leading-relaxed">{detail}</p>
        </div>

        <div className="pt-4 border-t border-slate-100 mt-auto flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <span>{isEn ? 'Starting from ' : 'Başlangıç '}</span>
            <span className="font-mono tabular-nums font-bold text-slate-900">
              {formatTRY(minFare, isEn ? 'en' : 'tr')}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={service.slug}
              onClick={(e) => {
                e.preventDefault();
                onSelect();
              }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
            >
              {isEn ? 'Details' : 'Detaylar'}
            </a>
            <button
              type="button"
              onClick={() => {
                onSelect();
                onQuickOrder();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isEn ? 'Book Now' : 'Hemen Çağır'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export const SeoLandingSections: React.FC<SeoLandingSectionsProps> = ({
  activeSelection,
  onSelectSeoFocus,
  onStartQuickOrder,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [openFaqId, setOpenFaqId] = useState<string>(SEO_FAQ_ITEMS[0].id);

  const featuredServices = SEO_SERVICE_CATEGORIES.slice(0, 2);
  const secondaryServices = SEO_SERVICE_CATEGORIES.slice(2);

  const selectService = (service: SeoServiceCategory) => {
    onSelectSeoFocus({
      kind: 'service',
      id: service.id,
      slug: service.slug,
      title: isEn ? service.metaTitleEn : service.metaTitleTr,
      description: isEn ? service.metaDescEn : service.metaDescTr,
      label: isEn ? service.titleEn : service.titleTr,
    });
  };

  const selectCity = (city: SeoCityHub) => {
    onSelectSeoFocus({
      kind: 'city',
      id: city.id,
      slug: city.slug,
      title: isEn ? city.metaTitleEn : city.metaTitleTr,
      description: isEn ? city.metaDescEn : city.metaDescTr,
      label: isEn ? city.cityEn : city.cityTr,
    });
  };

  return (
    <>
      {/* Section 1: Express Service Categories (Moto Kurye, Panelvan Kurye, Gece, Evrak, E-Ticaret) */}
      <section
        id="hizmetler"
        aria-labelledby="hizmetler-heading"
        className="border-t border-slate-200 bg-white py-14 lg:py-16"
      >
        <div className="max-w-6xl mx-auto px-6 lg:px-12 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-blue-700">
              {isEn ? 'Express Urban Fleet' : 'Şehir İçi Ekspres Kurye Hizmetleri'}
            </p>
            <h2
              id="hizmetler-heading"
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {isEn
                ? 'Moto Courier and Closed-Body Panel Van Options for Every Parcel'
                : 'Her Gönderi Boyutuna Uygun Moto Kurye ve Kapalı Kasa Panelvan Çözümleri'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isEn
                ? 'Choose instant fixed-tariff dispatch or request live bids from the 3 nearest verified couriers for documents, parcels, and commercial freight.'
                : 'Acil evraklardan 750 kg ticari paletlere kadar şeffaf mesafe tarifesiyle anında kurye çağırın veya en yakın 3 onaylı kuryeden canlı fiyat teklifi alın.'}
            </p>
          </div>

          {activeSelection && (
            <div className="bg-blue-50/60 border border-blue-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-semibold text-blue-800">
                  {isEn ? 'Selected Express Route / Service' : 'Seçili Hizmet / Bölge Odağı'}:{' '}
                  {activeSelection.label}
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{activeSelection.description}</p>
              </div>
              <button
                type="button"
                onClick={onStartQuickOrder}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <span>{isEn ? 'Start Express Order' : 'Hemen Gönderi Oluştur'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Marquee 2-Column Visual Showcase (Moto Kurye & Panelvan Kurye) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {featuredServices.map((service) => (
              <ServicePhotoCard
                key={service.id}
                service={service}
                isEn={isEn}
                isSelected={activeSelection?.id === service.id}
                onSelect={() => selectService(service)}
                onQuickOrder={onStartQuickOrder}
              />
            ))}
          </div>

          {/* 3-Column Secondary Express Services (Gece Kurye, Evrak & Zarf, E-Ticaret Koli) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {secondaryServices.map((service) => {
              const Icon =
                service.id === 'gece-kurye'
                  ? Moon
                  : service.id === 'evrak-zarf-kurye'
                    ? FileText
                    : Package;
              const isSelected = activeSelection?.id === service.id;
              return (
                <article
                  key={service.id}
                  className={`bg-slate-50/70 rounded-xl border p-5 flex flex-col justify-between space-y-4 transition-colors ${
                    isSelected ? 'border-blue-700 bg-blue-50/30' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <Icon className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="font-mono tabular-nums">
                        {isEn ? service.etaEn : service.etaTr}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {isEn ? service.titleEn : service.titleTr}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isEn ? service.shortDescEn : service.shortDescTr}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {isEn ? service.capacityEn : service.capacityTr}
                    </span>
                    <a
                      href={service.slug}
                      onClick={(e) => {
                        e.preventDefault();
                        selectService(service);
                        onStartQuickOrder();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>{isEn ? 'Dispatch' : 'Kurye Çağır'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Local SEO City & District Hubs (Internal Linking) */}
      <section
        id="hizmet-bolgeleri"
        aria-labelledby="bolgeler-heading"
        className="border-t border-slate-200 bg-slate-50 py-14 lg:py-16"
      >
        <div className="max-w-6xl mx-auto px-6 lg:px-12 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-blue-700">
                {isEn ? 'Local Express Coverage' : 'Yerel ve Şehir İçi Hizmet Bölgeleri'}
              </p>
              <h2
                id="bolgeler-heading"
                className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {isEn
                  ? 'Fast Moto & Panel Van Coverage Across Major Turkish Cities'
                  : 'Bursa, İstanbul, Ankara ve İzmir Merkez İlçelerinde Hızlı Kurye Ağı'}
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Clock className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                {isEn
                  ? '5 km GeoHash nearest-courier dispatch'
                  : '5 km GeoHash ile en yakın onaylı kurye eşleştirmesi'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {SEO_CITY_HUBS.map((hub) => {
              const isSelected = activeSelection?.id === hub.id;
              return (
                <article
                  key={hub.id}
                  className={`bg-white rounded-xl border p-5 flex flex-col justify-between space-y-4 transition-colors ${
                    isSelected ? 'border-blue-700' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
                        <span>{isEn ? hub.cityEn : hub.cityTr}</span>
                      </h3>
                      <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
                        {isEn ? hub.etaEn : hub.etaTr}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isEn ? hub.summaryEn : hub.summaryTr}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {hub.districts.join(' · ')}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <a
                      href={hub.slug}
                      onClick={(e) => {
                        e.preventDefault();
                        selectCity(hub);
                        onStartQuickOrder();
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
                    >
                      <span>
                        {isEn ? `Book in ${hub.cityEn.replace(' Courier', '')}` : `${hub.cityTr} Çağır`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: SEO FAQ Section synchronized verbatim with FAQPage JSON-LD */}
      <section
        id="sss"
        aria-labelledby="sss-heading"
        className="border-t border-slate-200 bg-white py-14 lg:py-16"
      >
        <div className="max-w-4xl mx-auto px-6 lg:px-12 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-blue-700">
              {isEn ? 'Frequently Asked Questions' : 'Sıkça Sorulan Sorular (SSS)'}
            </p>
            <h2
              id="sss-heading"
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
            >
              {isEn
                ? 'Everything About Express Moto & Panel Van Delivery'
                : 'Moto Kurye, Panelvan Kurye ve Teslimat Güvenliği Hakkında'}
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {SEO_FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              const question = isEn ? item.questionEn : item.questionTr;
              const answer = isEn ? item.answerEn : item.answerTr;
              return (
                <article key={item.id} className="py-4">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${item.id}`}
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                      className="w-full text-left flex items-center justify-between gap-4 py-1 text-sm sm:text-base font-semibold text-slate-900 hover:text-blue-700 transition-colors"
                    >
                      <span>{question}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-blue-700' : ''
                        }`}
                      />
                    </button>
                  </h3>
                  <div
                    id={`faq-panel-${item.id}`}
                    className={`pt-2.5 text-sm text-slate-600 leading-relaxed ${
                      isOpen ? 'block' : 'hidden'
                    }`}
                  >
                    {answer}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
};

interface SeoFooterProps {
  onSelectSeoFocus: (selection: ActiveSeoSelection) => void;
  onStartQuickOrder: () => void;
}

export const SeoFooter: React.FC<SeoFooterProps> = ({
  onSelectSeoFocus,
  onStartQuickOrder,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const selectService = (service: SeoServiceCategory) => {
    onSelectSeoFocus({
      kind: 'service',
      id: service.id,
      slug: service.slug,
      title: isEn ? service.metaTitleEn : service.metaTitleTr,
      description: isEn ? service.metaDescEn : service.metaDescTr,
      label: isEn ? service.titleEn : service.titleTr,
    });
  };

  const selectCity = (city: SeoCityHub) => {
    onSelectSeoFocus({
      kind: 'city',
      id: city.id,
      slug: city.slug,
      title: isEn ? city.metaTitleEn : city.metaTitleTr,
      description: isEn ? city.metaDescEn : city.metaDescTr,
      label: isEn ? city.cityEn : city.cityTr,
    });
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300 px-6 lg:px-12 py-12">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand Summary */}
          <div className="space-y-3">
            <a
              href={ULAX_LINKS.home}
              className="text-base font-bold tracking-tight text-white hover:text-blue-400 transition-colors inline-block"
            >
              ULAX
            </a>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isEn
                ? 'Real-time urban express moto courier and closed-body panel van network across Turkey with live GPS tracking and 4-digit PIN delivery security.'
                : 'Türkiye genelinde canlı GPS takipli, 4 haneli teslimat PIN korumalı şehir içi acil moto kurye ve kapalı kasa panelvan kurye ağı.'}
            </p>
            <div className="text-xs text-slate-400 space-y-1 pt-1">
              <div>
                <a href={ULAX_CONTACT.infoMailto} className="hover:text-white transition-colors">
                  {ULAX_CONTACT.infoEmail}
                </a>
              </div>
              <div>
                <a href={ULAX_CONTACT.supportMailto} className="hover:text-white transition-colors">
                  {ULAX_CONTACT.supportEmail}
                </a>
              </div>
            </div>
          </div>

          {/* Express Services Internal Links */}
          <nav aria-label={isEn ? 'Courier Services' : 'Kurye Hizmetleri'} className="space-y-3">
            <h3 className="text-xs font-semibold text-white">
              {isEn ? 'Courier Services' : 'Kurye Hizmetleri'}
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              {SEO_SERVICE_CATEGORIES.map((service) => (
                <li key={service.id}>
                  <a
                    href={service.slug}
                    onClick={(e) => {
                      e.preventDefault();
                      selectService(service);
                      onStartQuickOrder();
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {isEn ? service.titleEn : service.titleTr}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Local SEO City Links */}
          <nav aria-label={isEn ? 'Service Regions' : 'Hizmet Bölgeleri'} className="space-y-3">
            <h3 className="text-xs font-semibold text-white">
              {isEn ? 'Regional Courier Hubs' : 'Hizmet Bölgeleri'}
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              {SEO_CITY_HUBS.map((hub) => (
                <li key={hub.id}>
                  <a
                    href={hub.slug}
                    onClick={(e) => {
                      e.preventDefault();
                      selectCity(hub);
                      onStartQuickOrder();
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {isEn
                      ? `${hub.cityEn} (${hub.districts.slice(0, 2).join(', ')})`
                      : `${hub.cityTr} (${hub.districts.slice(0, 2).join(', ')})`}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Corporate & Legal Links */}
          <nav aria-label={isEn ? 'Corporate and Legal' : 'Kurumsal ve Yasal'} className="space-y-3">
            <h3 className="text-xs font-semibold text-white">
              {isEn ? 'Corporate & Legal' : 'Kurumsal ve Yasal'}
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <a href="#hizmetler" className="hover:text-white transition-colors">
                  {isEn ? 'Pricing & Services' : 'Hizmetler ve Tarifeler'}
                </a>
              </li>
              <li>
                <a href="#sss" className="hover:text-white transition-colors">
                  {isEn ? 'FAQ' : 'Sıkça Sorulan Sorular'}
                </a>
              </li>
              <li>
                <a
                  href={ULAX_LINKS.support}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {isEn ? 'Support Center' : 'Destek Merkezi'}
                </a>
              </li>
              <li>
                <a
                  href={ULAX_LINKS.terms}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {isEn ? 'Terms of Use' : 'Kullanım Koşulları'}
                </a>
              </li>
              <li>
                <a
                  href={ULAX_LINKS.privacy}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {isEn ? 'Privacy Policy' : 'Gizlilik Politikası'}
                </a>
              </li>
              <li>
                <a
                  href={ULAX_LINKS.kvkk}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {isEn ? 'Data Protection (KVKK)' : 'KVKK Aydınlatma Metni'}
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            © {new Date().getFullYear()} ULAX ({ULAX_LINKS.home.replace('https://', '')})
          </span>
          <span>
            {isEn
              ? 'Express Moto Courier · Closed-Body Panel Van · 4-Digit PIN Delivery Security'
              : 'Acil Moto Kurye · Kapalı Kasa Panelvan Kurye · 4 Haneli PIN Teslimat Güvenliği'}
          </span>
        </div>
      </div>
    </footer>
  );
};
