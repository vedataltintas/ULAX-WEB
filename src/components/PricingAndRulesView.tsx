import React, { useState } from 'react';
import { ExternalLink, FileText, LifeBuoy, Mail } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  calculateDeliveryPrice,
  COURIER_SEARCH_RADIUS_METERS,
  formatTRY,
  MIN_GPS_UPDATE_METERS,
  TARIFFS,
} from '../lib/pricing';
import { ULAX_CONTACT, ULAX_LINKS } from '../lib/siteConfig';
import { getPackageLabels, getVehicleLabels, PackageType } from '../types/logistics';

export const PricingAndRulesView: React.FC = () => {
  const { lang, t } = useLanguage();
  const [simKm, setSimKm] = useState(8);
  const [simPkg, setSimPkg] = useState<PackageType>('small_box');
  const sim = calculateDeliveryPrice(simPkg, simKm);

  const packageLabels = getPackageLabels(lang);
  const vehicleLabels = getVehicleLabels(lang);

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{t.pricingHeading}</h1>
        <p className="text-sm text-slate-500">{t.pricingSubheading}</p>
      </div>

      {/* Pricing Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-bold text-slate-900">{t.tariffTableTitle}</h2>
          <span className="text-xs font-mono text-slate-500">{t.commissionRatioLabel}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">{t.thPkgType}</th>
                <th className="py-3 px-6">{t.thReqVehicle}</th>
                <th className="py-3 px-6 text-right">{t.thBaseFee}</th>
                <th className="py-3 px-6 text-right">{t.thPerKmFee}</th>
                <th className="py-3 px-6 text-right">{t.thMinTotal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(['envelope', 'small_box', 'pallet'] as PackageType[]).map((pkg) => {
                const tariff = TARIFFS[pkg];
                const info = packageLabels[pkg];
                return (
                  <tr key={pkg}>
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{info.title}</div>
                      <div className="text-xs text-slate-500">{info.maxWeight}</div>
                    </td>
                    <td className="py-3.5 px-6 text-slate-700">
                      {vehicleLabels[tariff.requiredVehicle]}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                      {formatTRY(tariff.baseFee, lang)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                      {formatTRY(tariff.perKmFee, lang)}/km
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatTRY(tariff.minTotal, lang)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Fee & Commission Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-sm font-bold text-slate-900">{t.simTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['envelope', 'small_box', 'pallet'] as PackageType[]).map((pkg) => (
                <button
                  key={pkg}
                  type="button"
                  onClick={() => setSimPkg(pkg)}
                  className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    simPkg === pkg ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {packageLabels[pkg].title}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{t.simDistanceLabel}</span>
                <span className="font-mono font-bold tabular-nums text-slate-900">{simKm} km</span>
              </div>
              <input
                type="range"
                min={1}
                max={45}
                step={1}
                value={simKm}
                onChange={(e) => setSimKm(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">{t.simCustomerTotal}</span>
              <span className="font-mono font-bold tabular-nums text-sm text-slate-900">
                {formatTRY(sim.totalPrice, lang)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{t.simCourierNet}</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {formatTRY(sim.courierEarning, lang)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{t.simPlatformComm}</span>
              <span className="font-mono font-semibold tabular-nums text-blue-700">
                {formatTRY(sim.commission, lang)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Firebase Architecture Invariants */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">{t.inv1Title}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">{t.inv1Desc}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {COURIER_SEARCH_RADIUS_METERS / 1000} {t.inv2TitleSuffix}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">{t.inv2Desc}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {MIN_GPS_UPDATE_METERS} {t.inv3TitleSuffix}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {t.inv3DescPrefix} {MIN_GPS_UPDATE_METERS} {t.inv3DescSuffix}
          </p>
        </div>
      </section>

      {/* Legal Contracts, Support & Contact (ulax.com.tr) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t.legalSectionTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.legalSectionSub}</p>
          </div>
          <a
            href={ULAX_LINKS.home}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline self-start"
          >
            ulax.com.tr
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-700" />
              {t.legalDocsTitle}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={ULAX_LINKS.terms}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                {t.terms}
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.courierAgreement}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                {t.courierAgreement}
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.privacy}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                {t.privacyPolicy}
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.kvkk}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                {t.kvkkFull}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <LifeBuoy className="w-4 h-4 text-blue-700" />
              {t.supportChannelsTitle}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <a
                  href={ULAX_LINKS.support}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1 font-medium"
                >
                  {t.supportCenterLink}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <a
                  href={ULAX_LINKS.contact}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  {t.contactFormLink}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-3 flex-wrap pt-1 text-slate-500">
                <a
                  href={ULAX_CONTACT.supportMailto}
                  className="inline-flex items-center gap-1 hover:text-slate-900 font-mono"
                >
                  <Mail className="w-3 h-3" />
                  {ULAX_CONTACT.supportEmail}
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href={ULAX_CONTACT.infoMailto}
                  className="hover:text-slate-900 font-mono"
                >
                  {ULAX_CONTACT.infoEmail}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
