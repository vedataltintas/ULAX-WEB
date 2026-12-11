import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Database,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SeoHead } from '../context/SeoHeadContext';
import { COUNTRY_DIAL_OPTIONS } from '../lib/i18n';
import {
  buildCourierServiceSchema,
  buildFaqSchema,
  buildOrganizationAndWebsiteSchema,
  getHomeSeoMeta,
  SEO_CITY_HUBS,
  SEO_SERVICE_CATEGORIES,
} from '../lib/seoConfig';
import { DemoPersonaId } from '../services/demoSeederService';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ActiveSeoSelection, SeoFooter, SeoLandingSections } from './SeoLandingSections';
import { UlaxLogo } from './UlaxLogo';

interface AuthLandingProps {
  onDemoLoginSuccess?: (personaId: DemoPersonaId) => void;
}

type AuthTab = 'google' | 'phone' | 'email';
type EmailSubMode = 'login' | 'register' | 'reset';

const RECAPTCHA_CONTAINER_ID = 'ulax-recaptcha-container';

const IS_DEV_MODE =
  import.meta.env.DEV ||
  typeof window === 'undefined' ||
  window.location.hostname.includes('localhost') ||
  window.location.hostname.includes('ais-dev') ||
  window.location.hostname.includes('ais-pre');

export const AuthLanding: React.FC<AuthLandingProps> = ({ onDemoLoginSuccess }) => {
  const { lang, t } = useLanguage();
  const {
    signInWithGoogle,
    sendPhoneVerificationCode,
    verifyPhoneCode,
    resetPhoneVerification,
    phoneConfirmationPending,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    signInWithDemoPersona,
    runDemoSeed,
    authError,
    authNotice,
    clearAuthFeedback,
    seeding,
    seedMessage,
  } = useAuth();

  const [authTab, setAuthTab] = useState<AuthTab>('google');
  const [signingIn, setSigningIn] = useState(false);
  const [busyPersona, setBusyPersona] = useState<DemoPersonaId | null>(null);
  const [activeSeoSelection, setActiveSeoSelection] = useState<ActiveSeoSelection | null>(null);

  // Resolve direct SEO landing paths (e.g., /moto-kurye, /panelvan-kurye, /bursa-moto-kurye)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname.toLowerCase();
    const isEn = lang === 'en';
    const matchedService = SEO_SERVICE_CATEGORIES.find(
      (s) => s.slug === pathname || (pathname === '/acil-kurye' && s.id === 'acil-moto-kurye')
    );
    if (matchedService) {
      setActiveSeoSelection({
        kind: 'service',
        id: matchedService.id,
        slug: matchedService.slug,
        title: isEn ? matchedService.metaTitleEn : matchedService.metaTitleTr,
        description: isEn ? matchedService.metaDescEn : matchedService.metaDescTr,
        label: isEn ? matchedService.titleEn : matchedService.titleTr,
      });
      return;
    }
    const matchedCity = SEO_CITY_HUBS.find(
      (c) => pathname === c.slug || pathname.startsWith(`/${c.id}-`)
    );
    if (matchedCity) {
      setActiveSeoSelection({
        kind: 'city',
        id: matchedCity.id,
        slug: matchedCity.slug,
        title: isEn ? matchedCity.metaTitleEn : matchedCity.metaTitleTr,
        description: isEn ? matchedCity.metaDescEn : matchedCity.metaDescTr,
        label: isEn ? matchedCity.cityEn : matchedCity.cityTr,
      });
    }
  }, [lang]);

  const homeSeo = useMemo(() => getHomeSeoMeta(lang), [lang]);
  const landingSchemas = useMemo(
    () => [
      { id: 'org-website', data: buildOrganizationAndWebsiteSchema(lang) },
      { id: 'courier-service', data: buildCourierServiceSchema(lang) },
      { id: 'faq-page', data: buildFaqSchema(lang) },
    ],
    [lang]
  );

  const handleSelectSeoFocus = (selection: ActiveSeoSelection) => {
    setActiveSeoSelection(selection);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        window.history.replaceState(null, '', selection.slug);
      } catch {
        // Ignore history restriction in sandboxed iframes
      }
    }
  };

  const handleStartQuickOrder = () => {
    const authEl = document.getElementById('auth-panel');
    if (authEl) {
      authEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Phone SMS Auth state
  const [countryIndex, setCountryIndex] = useState(0); // Default: +90 Turkey
  const [localPhone, setLocalPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sentPhoneDisplay, setSentPhoneDisplay] = useState('');

  // Email & Password Auth state
  const [emailMode, setEmailMode] = useState<EmailSubMode>('login');
  const [fullName, setFullName] = useState('');
  const [registerRole, setRegisterRole] = useState<'customer' | 'courier'>('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const selectedCountry = COUNTRY_DIAL_OPTIONS[countryIndex] ?? COUNTRY_DIAL_OPTIONS[0];

  const handleTabSwitch = (nextTab: AuthTab) => {
    setAuthTab(nextTab);
    clearAuthFeedback();
  };

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    await signInWithGoogle();
    setSigningIn(false);
  };

  const handleSendPhoneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = localPhone.replace(/\D/g, '').replace(/^0+/, '');
    const fullNumber = `${selectedCountry.dial}${digitsOnly}`;
    setSigningIn(true);
    const ok = await sendPhoneVerificationCode(fullNumber, RECAPTCHA_CONTAINER_ID);
    setSigningIn(false);
    if (ok) {
      setSentPhoneDisplay(`${selectedCountry.dial} ${localPhone.trim()}`);
      setOtpCode('');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    await verifyPhoneCode(otpCode);
    setSigningIn(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    if (emailMode === 'login') {
      await signInWithEmail(email, password);
    } else if (emailMode === 'register') {
      await registerWithEmail({
        fullName,
        role: registerRole,
        email,
        password,
      });
    } else {
      await sendPasswordReset(email);
    }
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

  const demoPersonaCopy: Record<DemoPersonaId, { label: string; subtitle: string }> = {
    demo_customer_1: { label: t.demoCustomerLabel, subtitle: t.demoCustomerSub },
    demo_courier_moto_1: { label: t.demoMotoLabel, subtitle: t.demoMotoSub },
    demo_courier_van_1: { label: t.demoVanLabel, subtitle: t.demoVanSub },
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <SeoHead
        title={activeSeoSelection?.title ?? homeSeo.title}
        description={activeSeoSelection?.description ?? homeSeo.description}
        canonicalPath={activeSeoSelection?.slug ?? homeSeo.canonicalPath}
        robots={homeSeo.robots}
        ogType={homeSeo.ogType}
        ogImage={homeSeo.ogImage}
        keywords={homeSeo.keywords}
        lang={lang}
        jsonLd={landingSchemas}
      />

      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 lg:px-12 flex items-center justify-between gap-8">
        <a href="/" className="whitespace-nowrap shrink-0" aria-label="ULAX Ana Sayfa">
          <UlaxLogo variant="light" />
        </a>

        <nav
          aria-label={lang === 'en' ? 'Primary navigation' : 'Ana menü'}
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#hizmetler"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'Services' : 'Hizmetler'}
          </a>
          <a
            href="#nasil-calisir"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.navHowItWorks}
          </a>
          <a
            href="#hizmet-bolgeleri"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'Regions' : 'Bölgeler'}
          </a>
          <a
            href="#sss"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'FAQ' : 'SSS'}
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <LanguageSwitcher variant="light" />
          <a
            href="#auth-panel"
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.headerSignInCta}
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">
        <section
          aria-labelledby="hero-heading"
          className="max-w-6xl w-full mx-auto px-6 lg:px-12 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start"
        >
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-semibold text-blue-700">{t.brandTagline}</p>
          <h1
            id="hero-heading"
            className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 tracking-tight leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            {t.heroTitle}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">{t.heroSubtitle}</p>

          {/* Structured Platform Capabilities Overview */}
          <div
            id="nasil-calisir"
            className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
          >
            <article className="p-5 flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900">{t.cap1Title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{t.cap1Desc}</p>
              </div>
            </article>

            <article className="p-5 flex items-start gap-3.5">
              <Bike className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900">{t.cap2Title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{t.cap2Desc}</p>
              </div>
            </article>

            <article id="guvenlik" className="p-5 flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900">{t.cap3Title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{t.cap3Desc}</p>
              </div>
            </article>
          </div>
        </div>

        {/* Right Multi-Provider Auth Card + Dev Demo Switcher */}
        <div id="auth-panel" className="lg:col-span-6 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                {t.authCardTitle}
              </h2>
              <p className="text-xs text-slate-500">{t.authCardSubtitle}</p>
            </div>

            {/* Auth Method Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleTabSwitch('google')}
                className={`py-2 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'google'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.authTabGoogle}
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('phone')}
                className={`py-2 px-2.5 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  authTab === 'phone'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                {t.authTabPhone}
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('email')}
                className={`py-2 px-2.5 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  authTab === 'email'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                {t.authTabEmail}
              </button>
            </div>

            {authError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                {authError}
              </div>
            )}

            {authNotice && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authNotice}</span>
              </div>
            )}

            {/* Tab 1: Google Sign-In */}
            {authTab === 'google' && (
              <div className="space-y-4 pt-1">
                <button
                  type="button"
                  onClick={() => void handleGoogleLogin()}
                  disabled={signingIn || seeding}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t.googleConnecting}
                    </>
                  ) : (
                    <>
                      {t.googleSignInBtn}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                <p className="text-xs text-slate-500 leading-relaxed">{t.googleHelper}</p>
              </div>
            )}

            {/* Tab 2: Phone Number (SMS OTP) */}
            {authTab === 'phone' && (
              <div className="space-y-4 pt-1">
                {!phoneConfirmationPending ? (
                  <form onSubmit={handleSendPhoneCode} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5 space-y-1.5">
                        <label
                          htmlFor="phone-country"
                          className="text-xs font-semibold text-slate-700 block"
                        >
                          {t.phoneCountryLabel}
                        </label>
                        <select
                          id="phone-country"
                          value={countryIndex}
                          onChange={(e) => setCountryIndex(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                        >
                          {COUNTRY_DIAL_OPTIONS.map((opt, idx) => (
                            <option key={`${opt.code}-${idx}`} value={idx}>
                              {opt.dial} · {lang === 'en' ? opt.nameEn : opt.nameTr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-7 space-y-1.5">
                        <label
                          htmlFor="phone-input"
                          className="text-xs font-semibold text-slate-700 block"
                        >
                          {t.phoneNumberLabel}
                        </label>
                        <input
                          id="phone-input"
                          type="tel"
                          inputMode="tel"
                          required
                          value={localPhone}
                          onChange={(e) => setLocalPhone(e.target.value)}
                          placeholder={t.phonePlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {signingIn ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t.phoneSendingCode}
                        </>
                      ) : (
                        <>
                          <Phone className="w-4 h-4" />
                          {t.phoneSendCodeBtn}
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-blue-700" />
                        {t.phoneOtpTitle}
                      </div>
                      <p className="text-xs text-slate-500">
                        {lang === 'en'
                          ? `${t.phoneOtpSubtitle} ${sentPhoneDisplay}`
                          : `${sentPhoneDisplay} ${t.phoneOtpSubtitle}`}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="otp-code"
                        className="text-xs font-semibold text-slate-700 block"
                      >
                        {t.phoneOtpLabel}
                      </label>
                      <input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 text-center text-lg font-mono tracking-[0.4em] bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn || otpCode.length !== 6}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {signingIn ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t.phoneVerifying}
                        </>
                      ) : (
                        <>
                          {t.phoneVerifyBtn}
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <button
                        type="button"
                        onClick={() => resetPhoneVerification()}
                        className="text-slate-600 hover:text-slate-900 font-medium underline underline-offset-2"
                      >
                        {t.phoneChangeNumber}
                      </button>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={(e) => void handleSendPhoneCode(e)}
                        className="text-blue-700 hover:text-blue-800 font-semibold"
                      >
                        {t.phoneResendCode}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Tab 3: Email & Password Login / Register / Reset */}
            {authTab === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4 pt-1">
                {emailMode === 'reset' ? (
                  <>
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-900">{t.resetPasswordTitle}</div>
                      <p className="text-xs text-slate-500">{t.resetPasswordHint}</p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="reset-email"
                        className="text-xs font-semibold text-slate-700 block"
                      >
                        {t.emailLabel}
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.emailPlaceholder}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors"
                    >
                      {signingIn ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t.emailProcessing}
                        </>
                      ) : (
                        t.resetPasswordSendBtn
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('login');
                        clearAuthFeedback();
                      }}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                    >
                      {t.resetPasswordBackBtn}
                    </button>
                  </>
                ) : (
                  <>
                    {emailMode === 'register' && (
                      <>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="reg-fullname"
                            className="text-xs font-semibold text-slate-700 block"
                          >
                            {t.emailFullNameLabel}
                          </label>
                          <input
                            id="reg-fullname"
                            type="text"
                            required
                            minLength={2}
                            maxLength={100}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder={t.emailFullNamePlaceholder}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-slate-700 block">
                            {t.emailRoleLabel}
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {(['customer', 'courier'] as const).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setRegisterRole(r)}
                                className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                                  registerRole === r
                                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                                }`}
                              >
                                {r === 'customer' ? t.roleCustomer : t.roleCourier}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-email"
                        className="text-xs font-semibold text-slate-700 block"
                      >
                        {t.emailLabel}
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.emailPlaceholder}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="auth-password"
                          className="text-xs font-semibold text-slate-700 block"
                        >
                          {t.passwordLabel}
                        </label>
                        {emailMode === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEmailMode('reset');
                              clearAuthFeedback();
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline"
                          >
                            {t.forgotPasswordLink}
                          </button>
                        )}
                      </div>
                      <input
                        id="auth-password"
                        type="password"
                        autoComplete={
                          emailMode === 'register' ? 'new-password' : 'current-password'
                        }
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.passwordPlaceholder}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      {signingIn ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t.emailProcessing}
                        </>
                      ) : (
                        <>
                          {emailMode === 'login' ? t.emailLoginBtn : t.emailRegisterBtn}
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="text-center text-xs text-slate-600 pt-1">
                      {emailMode === 'login' ? (
                        <>
                          {t.noAccountPrompt}{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setEmailMode('register');
                              clearAuthFeedback();
                            }}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            {t.switchToRegister}
                          </button>
                        </>
                      ) : (
                        <>
                          {t.haveAccountPrompt}{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setEmailMode('login');
                              clearAuthFeedback();
                            }}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            {t.switchToLogin}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </form>
            )}

            {/* Invisible reCAPTCHA anchor for Firebase Phone Auth */}
            <div id={RECAPTCHA_CONTAINER_ID} />
          </section>

          {/* Quick Demo Login & Seeder Section (Development / Preview Mode) */}
          {IS_DEV_MODE && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{t.quickDemoTitle}</h2>
                  <p className="text-xs text-slate-500">{t.quickDemoSubtitle}</p>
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
                  {seeding ? t.loading : t.seedDemoBtn}
                </button>
              </div>

              {seedMessage && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{seedMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2">
                {(
                  ['demo_customer_1', 'demo_courier_moto_1', 'demo_courier_van_1'] as DemoPersonaId[]
                ).map((id) => {
                  const persona = demoPersonaCopy[id];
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
                      className="w-full text-left px-3.5 py-2.5 bg-slate-50/70 border border-slate-200 hover:border-blue-700 hover:bg-blue-50/30 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 text-blue-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {persona.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {persona.subtitle}
                          </div>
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
        </section>

        {/* Below-the-Fold Local SEO Services, City Hubs & FAQ Accordion */}
        <SeoLandingSections
          activeSelection={activeSeoSelection}
          onSelectSeoFocus={handleSelectSeoFocus}
          onStartQuickOrder={handleStartQuickOrder}
        />
      </main>

      <SeoFooter
        onSelectSeoFocus={handleSelectSeoFocus}
        onStartQuickOrder={handleStartQuickOrder}
      />
    </div>
  );
};
