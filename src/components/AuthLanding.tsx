import React, { useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Database,
  Loader2,
  MapPin,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ULAX_CONTACT, ULAX_LINKS } from '../lib/siteConfig';
import { DEMO_PERSONAS, DemoPersonaId } from '../services/demoSeederService';
import { UlaxLogo } from './UlaxLogo';

interface AuthLandingProps {
  onDemoLoginSuccess?: (personaId: DemoPersonaId) => void;
}

const IS_DEV_MODE =
  import.meta.env.DEV ||
  typeof window === 'undefined' ||
  window.location.hostname.includes('localhost') ||
  window.location.hostname.includes('ais-dev') ||
  window.location.hostname.includes('ais-pre');

export const AuthLanding: React.FC<AuthLandingProps> = ({ onDemoLoginSuccess }) => {
  const { signInWithGoogle, signInWithDemoPersona, runDemoSeed, authError, seeding, seedMessage } =
    useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [busyPersona, setBusyPersona] = useState<DemoPersonaId | null>(null);

  const handleLogin = async () => {
    setSigningIn(true);
    await signInWithGoogle();
    setSigningIn(false);
  };

  const handleQuickDemoLogin = async (personaId: DemoPersonaId) => {
    setBusyPersona(personaId);
    const ok = await signInWithDemoPersona(personaId);
    setBusyPersona(null);
    if (ok) {
      onDemoLoginSuccess?.(personaId);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 lg:px-12 flex items-center justify-between gap-8">
        <UlaxLogo variant="light" />

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#nasil-calisir"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Nasıl Çalışır
          </a>
          <a
            href="#guvenlik"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Güvenlik ve Onay
          </a>
        </nav>

        <button
          type="button"
          onClick={() => void handleLogin()}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Google ile Giriş Yap
        </button>
      </header>

      {/* Main Split Entry */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 lg:px-12 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold text-blue-700">
            Ulax-web · Gerçek Zamanlı Şehir İçi Kurye Ağı
          </p>
          <h1
            className="text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Dakikalar içinde kurye çağırın, teslimatı haritada canlı izleyin.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Google Maps rota mesafesiyle şeffaf ücretlendirme, 5 km GeoHash kurye havuzu,
            çakışmasız Firestore Transaction ataması ve 4 haneli teslimat PIN doğrulaması tek
            platformda.
          </p>

          {authError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 max-w-xl">
              {authError}
            </div>
          )}

          {seedMessage && (
            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 max-w-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{seedMessage}</span>
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleLogin()}
              disabled={signingIn || seeding}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              {signingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Bağlanıyor...
                </>
              ) : (
                <>
                  Google Hesabı ile Başla
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {/* Quick Demo Login & Seeder Section (Development / Preview Mode) */}
          {IS_DEV_MODE && (
            <section className="mt-8 pt-6 border-t border-slate-200 max-w-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Hızlı Demo Girişi</h2>
                  <p className="text-xs text-slate-500">
                    Geliştirme ve test modu · Bursa Osmangazi & Nilüfer hazır senaryosu
                  </p>
                </div>

                <button
                  type="button"
                  disabled={seeding || busyPersona !== null}
                  onClick={() => void runDemoSeed()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
                >
                  {seeding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  ) : (
                    <Database className="w-3.5 h-3.5 text-blue-700" />
                  )}
                  {seeding ? 'Yükleniyor...' : 'Demo Senaryoyu Yükle / Sıfırla'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {(
                  ['demo_customer_1', 'demo_courier_moto_1', 'demo_courier_van_1'] as DemoPersonaId[]
                ).map((id) => {
                  const persona = DEMO_PERSONAS[id];
                  const isBusy = busyPersona === id;
                  const Icon =
                    id === 'demo_customer_1'
                      ? User
                      : id === 'demo_courier_moto_1'
                        ? Bike
                        : Truck;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={seeding || busyPersona !== null}
                      onClick={() => void handleQuickDemoLogin(id)}
                      className="w-full text-left px-4 py-3 bg-white border border-slate-200 hover:border-blue-700 hover:bg-blue-50/30 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 text-blue-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">
                            {persona.label}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{persona.subtitle}</div>
                        </div>
                      </div>
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-700 shrink-0" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Structured Platform Capabilities Overview */}
        <div
          id="nasil-calisir"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
        >
          <div className="p-6 flex items-start gap-4">
            <MapPin className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                01. Müşteri Gönderi ve Canlı Takip
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Google Maps Places ile adres seçin; Zarf, Küçük Koli veya Kapalı Van tarifesini
                gerçek sürüş mesafesine göre anında görün.
              </p>
            </div>
          </div>

          <div className="p-6 flex items-start gap-4">
            <Bike className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                02. Onaylı Kurye Havuzu (5 km GeoHash)
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Yalnızca belgeleri doğrulanmış kuryeler çevresindeki siparişleri görür ve Firestore
                Transaction kilidiyle çakışmasız kabul eder.
              </p>
            </div>
          </div>

          <div id="guvenlik" className="p-6 flex items-start gap-4">
            <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                03. Admin Onay ve 4 Haneli PIN
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Ehliyet/P1-K1 belge onayı, 50 m akıllı konum güncellemesi ve teslimatta 4 haneli
                PIN doğrulaması ile uçtan uca güvenli teslimat.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 lg:px-12 py-5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={ULAX_LINKS.home}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-700 hover:text-blue-700 transition-colors"
            >
              ulax.com.tr
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={ULAX_CONTACT.infoMailto}
              className="hover:text-slate-900 transition-colors"
            >
              {ULAX_CONTACT.infoEmail}
            </a>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <a
              href={ULAX_LINKS.support}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Destek
            </a>
            <a
              href={ULAX_LINKS.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              İletişim
            </a>
            <a
              href={ULAX_LINKS.terms}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Kullanım Koşulları
            </a>
            <a
              href={ULAX_LINKS.privacy}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Gizlilik
            </a>
            <a
              href={ULAX_LINKS.kvkk}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              KVKK
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
