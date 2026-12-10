import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { mapFirebaseAuthError } from '../lib/i18n';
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
import { useLanguage } from './LanguageContext';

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
  authNotice: string | null;
  phoneConfirmationPending: boolean;
  seeding: boolean;
  seedMessage: string | null;
  clearAuthFeedback: () => void;
  signInWithGoogle: () => Promise<User | null>;
  sendPhoneVerificationCode: (e164Phone: string, recaptchaContainerId: string) => Promise<boolean>;
  verifyPhoneCode: (otpCode: string) => Promise<User | null>;
  resetPhoneVerification: () => void;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  registerWithEmail: (params: {
    fullName: string;
    role: 'customer' | 'courier';
    email: string;
    password: string;
  }) => Promise<User | null>;
  sendPasswordReset: (email: string) => Promise<boolean>;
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
  const { lang, t } = useLanguage();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoPersonaId, setDemoPersonaId] = useState<DemoPersonaId | null>(loadStoredPersona);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [courierProfile, setCourierProfile] = useState<CourierProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [phoneConfirmationPending, setPhoneConfirmationPending] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);
  const pendingRegistrationMetaRef = useRef<{
    fullName?: string;
    role?: 'customer' | 'courier';
  } | null>(null);

  // Sync Firebase Auth SMS & email template language with active app language
  useEffect(() => {
    auth.languageCode = lang;
  }, [lang]);

  const clearRecaptcha = useCallback(() => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore already-cleared widget
      }
      recaptchaVerifierRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, [clearRecaptcha]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const pendingMeta = pendingRegistrationMetaRef.current;
          pendingRegistrationMetaRef.current = null;
          await ensureUserProfile({
            uid: user.uid,
            email: user.email || `${user.uid}@phone.ulax.com.tr`,
            displayName:
              pendingMeta?.fullName ||
              user.displayName ||
              user.phoneNumber ||
              'ULAX User',
            phoneNumber: user.phoneNumber || '',
            role: pendingMeta?.role,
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

  const clearAuthFeedback = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, lang));
      return null;
    }
  }, [lang]);

  const sendPhoneVerificationCode = useCallback(
    async (e164Phone: string, recaptchaContainerId: string): Promise<boolean> => {
      setAuthError(null);
      setAuthNotice(null);

      const cleanedPhone = e164Phone.replace(/[\s\-()]/g, '').trim();
      if (!/^\+[1-9][0-9]{7,14}$/.test(cleanedPhone)) {
        setAuthError(t.phoneValidationError);
        return false;
      }

      try {
        clearRecaptcha();
        const container = document.getElementById(recaptchaContainerId);
        if (container) {
          container.replaceChildren();
        }

        const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
          size: 'invisible',
        });
        recaptchaVerifierRef.current = verifier;

        const confirmation = await signInWithPhoneNumber(auth, cleanedPhone, verifier);
        confirmationResultRef.current = confirmation;
        setPhoneConfirmationPending(true);
        setAuthNotice(t.phoneCodeSentNotice);
        return true;
      } catch (err) {
        clearRecaptcha();
        setAuthError(mapFirebaseAuthError(err, lang));
        return false;
      }
    },
    [clearRecaptcha, lang, t.phoneCodeSentNotice, t.phoneValidationError]
  );

  const verifyPhoneCode = useCallback(
    async (otpCode: string): Promise<User | null> => {
      setAuthError(null);
      setAuthNotice(null);

      const digits = otpCode.replace(/\D/g, '');
      if (digits.length !== 6) {
        setAuthError(t.phoneOtpValidationError);
        return null;
      }

      if (!confirmationResultRef.current) {
        setAuthError(t.authErrCodeExpired);
        setPhoneConfirmationPending(false);
        return null;
      }

      try {
        const cred = await confirmationResultRef.current.confirm(digits);
        await ensureUserProfile({
          uid: cred.user.uid,
          email: cred.user.email || `${cred.user.uid}@phone.ulax.com.tr`,
          displayName: cred.user.displayName || cred.user.phoneNumber || 'ULAX User',
          phoneNumber: cred.user.phoneNumber || '',
        });
        confirmationResultRef.current = null;
        setPhoneConfirmationPending(false);
        clearRecaptcha();
        return cred.user;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, lang));
        return null;
      }
    },
    [clearRecaptcha, lang, t.authErrCodeExpired, t.phoneOtpValidationError]
  );

  const resetPhoneVerification = useCallback(() => {
    confirmationResultRef.current = null;
    setPhoneConfirmationPending(false);
    clearRecaptcha();
    setAuthError(null);
    setAuthNotice(null);
  }, [clearRecaptcha]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      setAuthError(null);
      setAuthNotice(null);
      const cleanedEmail = email.trim();
      if (!cleanedEmail || !cleanedEmail.includes('@')) {
        setAuthError(t.emailValidationError);
        return null;
      }
      if (password.length < 6) {
        setAuthError(t.passwordValidationError);
        return null;
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, cleanedEmail, password);
        return cred.user;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, lang));
        return null;
      }
    },
    [lang, t.emailValidationError, t.passwordValidationError]
  );

  const registerWithEmail = useCallback(
    async (params: {
      fullName: string;
      role: 'customer' | 'courier';
      email: string;
      password: string;
    }): Promise<User | null> => {
      setAuthError(null);
      setAuthNotice(null);

      const cleanedName = params.fullName.trim();
      const cleanedEmail = params.email.trim();
      if (cleanedName.length < 2) {
        setAuthError(t.fullNameValidationError);
        return null;
      }
      if (!cleanedEmail || !cleanedEmail.includes('@')) {
        setAuthError(t.emailValidationError);
        return null;
      }
      if (params.password.length < 6) {
        setAuthError(t.passwordValidationError);
        return null;
      }

      const safeRole: 'customer' | 'courier' =
        params.role === 'courier' ? 'courier' : 'customer';
      pendingRegistrationMetaRef.current = {
        fullName: cleanedName,
        role: safeRole,
      };

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanedEmail, params.password);
        await updateProfile(cred.user, { displayName: cleanedName }).catch(() => {
          // Non-fatal if displayName update fails; Firestore profile still stores it
        });
        await ensureUserProfile({
          uid: cred.user.uid,
          email: cred.user.email || cleanedEmail,
          displayName: cleanedName,
          phoneNumber: cred.user.phoneNumber || '',
          role: safeRole,
        });
        return cred.user;
      } catch (err) {
        pendingRegistrationMetaRef.current = null;
        setAuthError(mapFirebaseAuthError(err, lang));
        return null;
      }
    },
    [lang, t.emailValidationError, t.fullNameValidationError, t.passwordValidationError]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      setAuthError(null);
      setAuthNotice(null);
      const cleanedEmail = email.trim();
      if (!cleanedEmail || !cleanedEmail.includes('@')) {
        setAuthError(t.emailValidationError);
        return false;
      }

      try {
        await sendPasswordResetEmail(auth, cleanedEmail);
        setAuthNotice(t.resetPasswordSent);
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, lang));
        return false;
      }
    },
    [lang, t.emailValidationError, t.resetPasswordSent]
  );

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
        setAuthError(t.demoSeedAdminOnly);
        return null;
      }
      const res = await seedOrResetDemoScenario();
      setSeedMessage(
        lang === 'en'
          ? `Demo scenario loaded: ${res.usersCount} customer, ${res.couriersCount} verified couriers (Bursa), ${res.ordersCount} open orders.`
          : `Demo senaryo yüklendi: ${res.usersCount} müşteri, ${res.couriersCount} onaylı kurye (Bursa), ${res.ordersCount} açık sipariş.`
      );
      return res;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.demoSeedFailed);
      return null;
    } finally {
      setSeeding(false);
    }
  }, [lang, t.demoSeedAdminOnly, t.demoSeedFailed]);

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
          setAuthError(t.demoSwitchAdminOnly);
          return false;
        }

        // Auto-seed demo scenario if the target demo document does not exist yet
        const checkCollection = personaId === 'demo_customer_1' ? 'users' : 'couriers';
        const existingSnap = await getDoc(doc(db, checkCollection, personaId));
        if (!existingSnap.exists()) {
          setSeeding(true);
          await seedOrResetDemoScenario();
          setSeedMessage(t.demoAutoCreated);
          setSeeding(false);
        }

        persistPersona(personaId);
        return true;
      } catch (err) {
        setSeeding(false);
        setAuthError(err instanceof Error ? err.message : t.demoQuickFailed);
        return false;
      }
    },
    [persistPersona, t.demoAutoCreated, t.demoQuickFailed, t.demoSwitchAdminOnly]
  );

  const switchDemoPersona = useCallback(
    (personaId: DemoPersonaId | null) => {
      persistPersona(personaId);
    },
    [persistPersona]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    setSeedMessage(null);
    resetPhoneVerification();
    persistPersona(null);
    await signOut(auth);
  }, [persistPersona, resetPhoneVerification]);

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
        authNotice,
        phoneConfirmationPending,
        seeding,
        seedMessage,
        clearAuthFeedback,
        signInWithGoogle,
        sendPhoneVerificationCode,
        verifyPhoneCode,
        resetPhoneVerification,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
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
