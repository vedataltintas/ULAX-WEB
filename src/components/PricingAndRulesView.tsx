import React, { useState } from 'react';
import { ExternalLink, FileText, LifeBuoy, Mail } from 'lucide-react';
import {
  calculateDeliveryPrice,
  COMMISSION_RATE,
  COURIER_SEARCH_RADIUS_METERS,
  formatTRY,
  MIN_GPS_UPDATE_METERS,
  TARIFFS,
} from '../lib/pricing';
import { ULAX_CONTACT, ULAX_LINKS } from '../lib/siteConfig';
import { PACKAGE_LABELS, PackageType, VEHICLE_LABELS } from '../types/logistics';

export const PricingAndRulesView: React.FC = () => {
  const [simKm, setSimKm] = useState(8);
  const [simPkg, setSimPkg] = useState<PackageType>('small_box');
  const sim = calculateDeliveryPrice(simPkg, simKm);

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      <div className="space-y-1">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          Tarife, Komisyon ve Sistem Kuralları
        </h1>
        <p className="text-sm text-slate-500">
          Mesafe bazlı şeffaf ücretlendirme formülü, kurye hak ediş oranı ve aktif Firebase güvenlik
          politikaları.
        </p>
      </div>

      {/* Pricing Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Araç ve Paket Tarife Tablosu</h2>
          <span className="text-xs font-mono text-slate-500">
            Platform Komisyonu: %{Math.round(COMMISSION_RATE * 100)} · Kurye Payı: %
            {Math.round((1 - COMMISSION_RATE) * 100)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Paket Tipi</th>
                <th className="py-3 px-6">Gerekli Araç</th>
                <th className="py-3 px-6 text-right">Taban Ücret</th>
                <th className="py-3 px-6 text-right">Km Başı Ücret</th>
                <th className="py-3 px-6 text-right">Minimum Tutar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(['envelope', 'small_box', 'pallet'] as PackageType[]).map((pkg) => {
                const t = TARIFFS[pkg];
                const info = PACKAGE_LABELS[pkg];
                return (
                  <tr key={pkg}>
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{info.title}</div>
                      <div className="text-xs text-slate-500">{info.maxWeight}</div>
                    </td>
                    <td className="py-3.5 px-6 text-slate-700">{VEHICLE_LABELS[t.requiredVehicle]}</td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                      {formatTRY(t.baseFee)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-900">
                      {formatTRY(t.perKmFee)}/km
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatTRY(t.minTotal)}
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
        <h2 className="text-sm font-bold text-slate-900">Mesafe ve Komisyon Simülatörü</h2>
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
                  {PACKAGE_LABELS[pkg].title}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Rota Mesafesi</span>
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
              <span className="text-slate-600">Müşteri Toplam Tutarı</span>
              <span className="font-mono font-bold tabular-nums text-sm text-slate-900">
                {formatTRY(sim.totalPrice)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Kurye Net Kazancı (%82)</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {formatTRY(sim.courierEarning)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Platform Komisyonu (%18)</span>
              <span className="font-mono font-semibold tabular-nums text-blue-700">
                {formatTRY(sim.commission)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Firebase Architecture Invariants */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">İlk Onaylayan İşi Alır</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Sipariş kabulünde Firestore <code className="font-mono">runTransaction</code> kullanılır.
            Aynı anda iki kurye tıklasa bile yalnızca ilk işlem{' '}
            <code className="font-mono">courierId == null</code> koşulunu geçer.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {COURIER_SEARCH_RADIUS_METERS / 1000} km GeoHash Eşleşmesi
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Sipariş alım noktaları ve kurye koordinatları GeoPoint + GeoHash ile indekslenir;
            yalnızca onaylı (<code className="font-mono">isVerified == true</code>) ve araç tipi
            uyumlu kuryeler havuzu görür.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {MIN_GPS_UPDATE_METERS} m Konum Tasarrufu
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Firestore yazma maliyetlerini optimize etmek için kurye GPS konumu en az{' '}
            {MIN_GPS_UPDATE_METERS} metre yer değiştirildiğinde veya mesai durumu değiştiğinde
            yazılır.
          </p>
        </div>
      </section>

      {/* Legal Contracts, Support & Contact (ulax.com.tr) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Sözleşmeler, Destek ve İletişim</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Resmi politika metinleri, kurye sözleşmesi ve müşteri destek kanalları.
            </p>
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
              Sözleşmeler ve Yasal Metinler
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={ULAX_LINKS.terms}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                Kullanım Koşulları
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.courierAgreement}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                Kurye Sözleşmesi
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.privacy}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                Gizlilik Politikası
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={ULAX_LINKS.kvkk}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                KVKK Aydınlatma Metni
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <LifeBuoy className="w-4 h-4 text-blue-700" />
              Destek ve İletişim Kanalları
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <a
                  href={ULAX_LINKS.support}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 hover:text-blue-700 inline-flex items-center gap-1 font-medium"
                >
                  Destek Merkezi (ulax.com.tr/destek)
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
                  İletişim Formu (ulax.com.tr/iletisim)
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
