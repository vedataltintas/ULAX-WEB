import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import {
  DemoPersonaId,
  seedOrResetDemoScenario,
  SeedResult,
} from '../services/demoSeederService';
import {
  ensureUserProfile,
  isBootstrappedAdmin,
  subscribeCourierProfile,
  subscribeUserProfile,
} from '../services/firestoreService';
import { initPushNotifications } from '../services/nativeService';
import { CourierProfile, UserProfile } from '../types/logistics';

const DEMO_PERSONA_STORAGE_KEY = 'ulax_active_demo_persona';

interface AuthContextValue {
  firebaseUser: User | null;
  effectiveUid: string | null;
  demoPersonaId: DemoPersonaId | null;
  userProfile: UserProfile | null;
  courierProfile: CourierProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  seeding: boolean;
  seedMessage: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signInWithDemoPersona: (personaId: DemoPersonaId) => Promise<boolean>;
  switchDemoPersona: (personaId: DemoPersonaId | null) => void;
  runDemoSeed: () => Promise<SeedResult | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredPersona(): DemoPersonaId | null {
  try {
    const val = sessionStorage.getItem(DEMO_PERSONA_STORAGE_KEY);
    if (
      val === 'demo_customer_1' ||
      val === 'demo_courier_moto_1' ||
      val === 'demo_courier_van_1'
    ) {
      return val;
    }
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoPersonaId, setDemoPersonaId] = useState<DemoPersonaId | null>(loadStoredPersona);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [courierProfile, setCourierProfile] = useState<CourierProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await ensureUserProfile({
            uid: user.uid,
            email: user.email || `${user.uid}@ulax.com.tr`,
            displayName: user.displayName || 'ULAX Kullanıcısı',
          });
        } catch (err) {
          console.error('Profil oluşturma hatası:', err);
        }
      } else {
        setUserProfile(null);
        setCourierProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified && isBootstrappedAdmin(firebaseUser.email)
  );

  // Only allow demo persona impersonation when signed in as verified admin (enforced by Firestore rules too)
  const activeDemoPersonaId = isAdmin ? demoPersonaId : null;
  const effectiveUid = activeDemoPersonaId ?? firebaseUser?.uid ?? null;

  useEffect(() => {
    if (!authReady || !firebaseUser || !effectiveUid) return;
    const unsubUser = subscribeUserProfile(effectiveUid, (profile) => {
      setUserProfile(profile);
    });
    const unsubCourier = subscribeCourierProfile(effectiveUid, (courier) => {
      setCourierProfile(courier);
    });
    return () => {
      unsubUser();
      unsubCourier();
    };
  }, [authReady, firebaseUser?.uid, effectiveUid]);

  // Register native push notifications (FCM) on Android/iOS and persist token to users/{uid}.fcmToken
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    let active = true;
    let cleanupFn: (() => Promise<void>) | null = null;

    void initPushNotifications(firebaseUser.uid)
      .then((res) => {
        if (!active) {
          void res.cleanup();
        } else {
          cleanupFn = res.cleanup;
        }
      })
      .catch((err) => {
        console.error('Push bildirim başlatma hatası:', err);
      });

    return () => {
      active = false;
      if (cleanupFn) {
        void cleanupFn();
      }
    };
  }, [authReady, firebaseUser?.uid]);

  const persistPersona = useCallback((personaId: DemoPersonaId | null) => {
    setDemoPersonaId(personaId);
    try {
      if (personaId) {
        sessionStorage.setItem(DEMO_PERSONA_STORAGE_KEY, personaId);
      } else {
        sessionStorage.removeItem(DEMO_PERSONA_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restriction
    }
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Giriş sırasında bir hata oluştu.';
      setAuthError(msg);
      return null;
    }
  }, []);

  const runDemoSeed = useCallback(async (): Promise<SeedResult | null> => {
    setAuthError(null);
    setSeedMessage(null);
    setSeeding(true);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        const cred = await signInWithPopup(auth, googleProvider);
        currentUser = cred.user;
      }
      if (!currentUser?.emailVerified || !isBootstrappedAdmin(currentUser.email)) {
        setAuthError(
          'Demo veri yükleme işlemi yalnızca yetkili yönetici Google hesabı ile yapılabilir.'
        );
        return null;
      }
      const res = await seedOrResetDemoScenario();
      setSeedMessage(
        `Demo senaryo yüklendi: ${res.usersCount} müşteri, ${res.couriersCount} onaylı kurye (Bursa), ${res.ordersCount} açık sipariş.`
      );
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Demo veriler yüklenemedi.';
      setAuthError(msg);
      return null;
    } finally {
      setSeeding(false);
    }
  }, []);

  const signInWithDemoPersona = useCallback(
    async (personaId: DemoPersonaId): Promise<boolean> => {
      setAuthError(null);
      try {
        let currentUser = auth.currentUser;
        if (!currentUser) {
          const cred = await signInWithPopup(auth, googleProvider);
          currentUser = cred.user;
        }
        if (!currentUser) return false;

        if (!currentUser.emailVerified || !isBootstrappedAdmin(currentUser.email)) {
          setAuthError(
            'Hızlı demo profil geçişi için yetkili yönetici hesabıyla oturum açmanız gerekir.'
          );
          return false;
        }

        // Auto-seed demo scenario if the target demo document does not exist yet
        const checkCollection = personaId === 'demo_customer_1' ? 'users' : 'couriers';
        const existingSnap = await getDoc(doc(db, checkCollection, personaId));
        if (!existingSnap.exists()) {
          setSeeding(true);
          await seedOrResetDemoScenario();
          setSeedMessage('Bursa demo senaryosu otomatik olarak oluşturuldu.');
          setSeeding(false);
        }

        persistPersona(personaId);
        return true;
      } catch (err) {
        setSeeding(false);
        const msg = err instanceof Error ? err.message : 'Hızlı demo girişi başarısız oldu.';
        setAuthError(msg);
        return false;
      }
    },
    [persistPersona]
  );

  const switchDemoPersona = useCallback(
    (personaId: DemoPersonaId | null) => {
      persistPersona(personaId);
    },
    [persistPersona]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    setSeedMessage(null);
    persistPersona(null);
    await signOut(auth);
  }, [persistPersona]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        effectiveUid,
        demoPersonaId: activeDemoPersonaId,
        userProfile,
        courierProfile,
        authReady,
        isAdmin,
        authError,
        seeding,
        seedMessage,
        signInWithGoogle,
        signInWithDemoPersona,
        switchDemoPersona,
        runDemoSeed,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
