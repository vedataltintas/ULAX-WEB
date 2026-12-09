import React, { useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Bike,
  Calculator,
  Database,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  PackageSearch,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthLanding } from './components/AuthLanding';
import { CourierPoolView } from './components/CourierPoolView';
import { CustomerOrderView } from './components/CustomerOrderView';
import { CustomerTrackingView } from './components/CustomerTrackingView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PricingAndRulesView } from './components/PricingAndRulesView';
import { ProfileModal } from './components/ProfileModal';
import { UlaxLogo } from './components/UlaxLogo';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ULAX_LINKS } from './lib/siteConfig';
import { DEMO_PERSONAS, DemoPersonaId } from './services/demoSeederService';

type WorkspaceView = 'new_order' | 'tracking' | 'courier' | 'admin' | 'pricing';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const VIEW_TITLES: Record<WorkspaceView, string> = {
  new_order: 'Yeni Gönderi',
  tracking: 'Canlı Takip ve Gönderilerim',
  courier: 'Kurye Havuzu',
  admin: 'Admin Onay Paneli',
  pricing: 'Tarife ve Kurallar',
};

const WorkspaceShell: React.FC = () => {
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center gap-2 text-sm text-slate-600 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
        Oturum doğrulanıyor...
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
    { id: 'new_order', label: 'Yeni Gönderi', icon: MapPin },
    { id: 'tracking', label: 'Gönderilerim', icon: PackageSearch },
    { id: 'courier', label: 'Kurye Havuzu', icon: Bike },
    ...(isAdmin ? [{ id: 'admin' as WorkspaceView, label: 'Admin Onay', icon: ShieldCheck }] : []),
    { id: 'pricing', label: 'Tarife ve Kurallar', icon: Calculator },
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
    ? DEMO_PERSONAS[demoPersonaId].shortLabel
    : isAdmin
      ? 'Yönetici'
      : userProfile?.role === 'courier'
        ? 'Kurye'
        : 'Müşteri';

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="tr" region="TR">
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
                  Demo Test Araçları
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
                    Yönetici Hesabım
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
                      {DEMO_PERSONAS[id].shortLabel}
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
                  {seeding ? 'Yükleniyor...' : 'Demo Senaryoyu Sıfırla'}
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
                <div className="text-xs font-semibold text-white truncate">
                  {userProfile?.fullName || firebaseUser.displayName || 'Kullanıcı'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {roleText} · {userProfile?.phone || 'Telefon ekle'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Çıkış Yap
            </button>

            <div className="px-3 pt-1 flex items-center gap-2.5 text-[11px] text-slate-500 flex-wrap">
              <a
                href={ULAX_LINKS.support}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                Destek
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={ULAX_LINKS.contact}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                İletişim
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={ULAX_LINKS.terms}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-200 transition-colors"
              >
                Sözleşmeler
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
                      Demo Profil Değiştir
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchPersona(null)}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 rounded"
                    >
                      Yönetici Hesabım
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
                        {DEMO_PERSONAS[id].shortLabel}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void runDemoSeed()}
                      className="w-full mt-2 px-3 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg"
                    >
                      {seeding ? 'Yükleniyor...' : 'Demo Senaryoyu Sıfırla'}
                    </button>
                  </div>
                )}
              </nav>
              <div className="p-4 border-t border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowProfileModal(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 rounded-lg"
                >
                  Profil ve Telefon
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full text-left px-3 py-2 text-xs text-slate-400 hover:text-white rounded-lg"
                >
                  Çıkış Yap
                </button>
                <div className="px-3 pt-1 flex items-center gap-2.5 text-[11px] text-slate-500">
                  <a
                    href={ULAX_LINKS.support}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-slate-200"
                  >
                    Destek
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={ULAX_LINKS.contact}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-slate-200"
                  >
                    İletişim
                  </a>
                </div>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Right Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar Contract: Breadcrumb left, 1 primary contextual action right */}
          <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Menüyü aç"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm truncate">
                <span className="text-slate-400 hidden sm:inline">ULAX</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-semibold text-slate-900 truncate">
                  {VIEW_TITLES[activeView]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="hidden sm:inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <span>{userProfile?.fullName || firebaseUser.displayName}</span>
                <span aria-hidden="true">·</span>
                <span>{roleText}</span>
              </button>

              {activeView !== 'new_order' && (
                <button
                  type="button"
                  onClick={() => setActiveView('new_order')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Kurye Çağır
                </button>
              )}
            </div>
          </header>

          {/* Active Workspace Content */}
          <main className="flex-1 min-h-0">
            {activeView === 'new_order' && (
              <CustomerOrderView
                onOrderCreated={(orderId) => {
                  setCreatedOrderId(orderId);
                  setActiveView('tracking');
                }}
              />
            )}
            {activeView === 'tracking' && (
              <CustomerTrackingView
                initialSelectedOrderId={createdOrderId}
                onNewOrderClick={() => setActiveView('new_order')}
              />
            )}
            {activeView === 'courier' && (
              <CourierPoolView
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
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
