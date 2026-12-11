import React, { useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Bike,
  Calculator,
  Database,
  Gavel,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  PackageSearch,
  ShieldCheck,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthLanding } from './components/AuthLanding';
import { CourierPoolView } from './components/CourierPoolView';
import { CustomerAuctionsView } from './components/CustomerAuctionsView';
import { CustomerOrderView } from './components/CustomerOrderView';
import { CustomerTrackingView } from './components/CustomerTrackingView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PricingAndRulesView } from './components/PricingAndRulesView';
import { ProfileModal } from './components/ProfileModal';
import { UlaxLogo } from './components/UlaxLogo';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { SeoHead, SeoHeadProvider } from './context/SeoHeadContext';
import { GOOGLE_MAPS_API_KEY } from './lib/mapsConfig';
import {
  buildCourierServiceSchema,
  buildOrganizationAndWebsiteSchema,
  getWorkspaceSeoMeta,
} from './lib/seoConfig';
import { ULAX_LINKS } from './lib/siteConfig';
import { DEMO_PERSONAS, DemoPersonaId } from './services/demoSeederService';

type WorkspaceView =
  | 'new_order'
  | 'auctions'
  | 'tracking'
  | 'courier'
  | 'courier_auctions'
  | 'admin'
  | 'pricing';

const WorkspaceShell: React.FC = () => {
  const { lang, t } = useLanguage();
  const {
    firebaseUser,
    userProfile,
    demoPersonaId,
    authReady,
    isAdmin,
    seeding,
    seedMessage,
    switchDemoPersona,
    runDemoSeed,
    logout,
  } = useAuth();
  const [activeView, setActiveView] = useState<WorkspaceView>('new_order');
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workspaceSeo = useMemo(() => getWorkspaceSeoMeta(activeView, lang), [activeView, lang]);
  const workspaceSchemas = useMemo(
    () => [
      { id: 'org-website', data: buildOrganizationAndWebsiteSchema(lang) },
      { id: 'courier-service', data: buildCourierServiceSchema(lang) },
    ],
    [lang]
  );

  const viewTitles: Record<WorkspaceView, string> = {
    new_order: t.viewTitleNewOrder,
    auctions: t.viewTitleAuctions,
    tracking: t.viewTitleTracking,
    courier: t.viewTitleCourier,
    courier_auctions: t.viewTitleLiveAuctions,
    admin: t.viewTitleAdmin,
    pricing: t.viewTitlePricing,
  };

  const demoShortLabels: Record<DemoPersonaId, string> = {
    demo_customer_1: t.demoCustomerShort,
    demo_courier_moto_1: t.demoMotoShort,
    demo_courier_van_1: t.demoVanShort,
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center gap-2 text-sm text-slate-600 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
        {t.loadingSession}
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthLanding
        onDemoLoginSuccess={(personaId) => {
          setActiveView(DEMO_PERSONAS[personaId].defaultView);
        }}
      />
    );
  }

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'new_order', label: t.navNewOrder, icon: MapPin },
    { id: 'auctions', label: t.navAuctions, icon: Gavel },
    { id: 'tracking', label: t.navTracking, icon: PackageSearch },
    { id: 'courier', label: t.navCourier, icon: Bike },
    { id: 'courier_auctions', label: t.navLiveAuctions, icon: Trophy },
    ...(isAdmin ? [{ id: 'admin' as WorkspaceView, label: t.navAdmin, icon: ShieldCheck }] : []),
    { id: 'pricing', label: t.navPricing, icon: Calculator },
  ];

  const handleSelectNav = (id: WorkspaceView) => {
    setActiveView(id);
    setMobileMenuOpen(false);
  };

  const handleSwitchPersona = (nextId: DemoPersonaId | null) => {
    switchDemoPersona(nextId);
    if (nextId) {
      setActiveView(DEMO_PERSONAS[nextId].defaultView);
    }
    setMobileMenuOpen(false);
  };

  const roleText = demoPersonaId
    ? demoShortLabels[demoPersonaId]
    : isAdmin
      ? t.roleAdmin
      : userProfile?.role === 'courier'
        ? t.roleCourier
        : t.roleCustomer;

  const displayAccountName =
    userProfile?.fullName ||
    firebaseUser.displayName ||
    firebaseUser.phoneNumber ||
    t.userFallback;

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language={lang}
      region="TR"
    >
      <SeoHead
        title={workspaceSeo.title}
        description={workspaceSeo.description}
        canonicalPath={workspaceSeo.canonicalPath}
        robots={workspaceSeo.robots}
        lang={lang}
        jsonLd={workspaceSchemas}
      />
      <div className="min-h-screen bg-slate-50 flex pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        {/* Desktop Sidebar (256px) */}
        <aside className="hidden lg:flex w-64 bg-slate-900 text-slate-200 flex-col shrink-0">
          <div className="h-16 px-6 flex items-center border-b border-slate-800">
            <UlaxLogo variant="dark" />
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Demo Test Controls inside Sidebar for Admin */}
            {isAdmin && (
              <div className="pt-5 mt-5 border-t border-slate-800 space-y-2.5">
                <div className="px-2 text-[11px] font-semibold text-slate-400">
                  {t.demoToolsTitle}
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleSwitchPersona(null)}
                    className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors ${
                      demoPersonaId === null
                        ? 'bg-slate-800 text-white font-semibold'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {t.myAdminAccount}
                  </button>
                  {(
                    [
                      'demo_customer_1',
                      'demo_courier_moto_1',
                      'demo_courier_van_1',
                    ] as DemoPersonaId[]
                  ).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSwitchPersona(id)}
                      className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors ${
                        demoPersonaId === id
                          ? 'bg-slate-800 text-white font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      {demoShortLabels[id]}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void runDemoSeed()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 rounded-lg transition-colors"
                >
                  {seeding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5 text-blue-400" />
                  )}
                  {seeding ? t.loading : t.resetDemoScenario}
                </button>

                {seedMessage && (
                  <p className="px-2 text-[11px] text-emerald-400 leading-snug">{seedMessage}</p>
                )}
              </div>
            )}
          </nav>

          <div className="p-4 border-t border-slate-800 space-y-3">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors flex items-center gap-3"
            >
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{displayAccountName}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {roleText} · {userProfile?.phone || firebaseUser.phoneNumber || t.addPhone}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.signOut}
            </button>

            <div className="px-3 pt-1 flex items-center gap-2.5 text-[11px] text-slate-500 flex-wrap">
              <a
                href={ULAX_LINKS.support}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                {t.support}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={ULAX_LINKS.contact}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                {t.contact}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={ULAX_LINKS.terms}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                {t.contracts}
              </a>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="w-64 bg-slate-900 text-slate-200 flex flex-col h-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
                <UlaxLogo variant="dark" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active ? 'bg-blue-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                {isAdmin && (
                  <div className="pt-4 mt-4 border-t border-slate-800 space-y-1.5">
                    <div className="px-2 text-[11px] font-semibold text-slate-400">
                      {t.demoSwitchProfile}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchPersona(null)}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded"
                    >
                      {t.myAdminAccount}
                    </button>
                    {(
                      [
                        'demo_customer_1',
                        'demo_courier_moto_1',
                        'demo_courier_van_1',
                      ] as DemoPersonaId[]
                    ).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSwitchPersona(id)}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded"
                      >
                        {demoShortLabels[id]}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void runDemoSeed()}
                      className="w-full mt-2 px-3 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg"
                    >
                      {seeding ? t.loading : t.resetDemoScenario}
                    </button>
                  </div>
                )}
              </nav>
              <div className="p-4 border-t border-slate-800 space-y-2.5">
                <div className="px-2">
                  <LanguageSwitcher variant="dark" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowProfileModal(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg"
                >
                  {t.profileAndPhone}
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full text-left px-3 py-2 text-xs text-slate-400 hover:text-white rounded-lg"
                >
                  {t.signOut}
                </button>
                <div className="px-3 pt-1 flex items-center gap-2.5 text-[11px] text-slate-500">
                  <a
                    href={ULAX_LINKS.support}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-slate-200"
                  >
                    {t.support}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={ULAX_LINKS.contact}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-slate-200"
                  >
                    {t.contact}
                  </a>
                </div>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Right Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar: Breadcrumb left, TR | EN switcher + account & primary action right */}
          <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label={t.openMenu}
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm truncate">
                <span className="text-slate-400 hidden sm:inline">ULAX</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-semibold text-slate-900 truncate">
                  {viewTitles[activeView]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="hidden md:inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <span>{displayAccountName}</span>
                <span aria-hidden="true">·</span>
                <span>{roleText}</span>
              </button>

              <LanguageSwitcher variant="light" />

              {activeView !== 'new_order' && (
                <button
                  type="button"
                  onClick={() => setActiveView('new_order')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {t.callCourier}
                </button>
              )}
            </div>
          </header>

          {/* Active Workspace Content */}
          <main className="flex-1 min-h-0">
            {activeView === 'new_order' && (
              <CustomerOrderView
                onOrderCreated={(orderId, pricingMode) => {
                  setCreatedOrderId(orderId);
                  setActiveView(pricingMode === 'bidding' ? 'auctions' : 'tracking');
                }}
              />
            )}
            {activeView === 'auctions' && (
              <CustomerAuctionsView
                initialSelectedOrderId={createdOrderId}
                onNewOrderClick={() => setActiveView('new_order')}
                onBidAccepted={(orderId) => {
                  setCreatedOrderId(orderId);
                  setActiveView('tracking');
                }}
              />
            )}
            {activeView === 'tracking' && (
              <CustomerTrackingView
                initialSelectedOrderId={createdOrderId}
                onNewOrderClick={() => setActiveView('new_order')}
                onOpenAuctionsClick={(orderId) => {
                  setCreatedOrderId(orderId);
                  setActiveView('auctions');
                }}
              />
            )}
            {(activeView === 'courier' || activeView === 'courier_auctions') && (
              <CourierPoolView
                initialTab={activeView === 'courier_auctions' ? 'auctions' : 'pool'}
                onGoToAdmin={isAdmin ? () => setActiveView('admin') : undefined}
              />
            )}
            {activeView === 'admin' && <AdminPanelView />}
            {activeView === 'pricing' && <PricingAndRulesView />}
          </main>
        </div>

        {showProfileModal && <ProfileModal onClose={() => setShowProfileModal(false)} />}
      </div>
    </APIProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SeoHeadProvider>
        <LanguageProvider>
          <AuthProvider>
            <WorkspaceShell />
          </AuthProvider>
        </LanguageProvider>
      </SeoHeadProvider>
    </ErrorBoundary>
  );
}
