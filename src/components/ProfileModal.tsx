import React, { useState } from 'react';
import { Loader2, Wallet, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatTRY } from '../lib/pricing';
import { updateUserProfile } from '../services/firestoreService';

interface ProfileModalProps {
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
  const { lang, t } = useLanguage();
  const { effectiveUid, firebaseUser, userProfile, demoPersonaId, isAdmin } = useAuth();
  const [fullName, setFullName] = useState(
    userProfile?.fullName ?? firebaseUser?.displayName ?? ''
  );
  const [phone, setPhone] = useState(
    userProfile?.phone ?? firebaseUser?.phoneNumber ?? '+90 5'
  );
  const [role, setRole] = useState<'customer' | 'courier'>(
    userProfile?.role === 'courier' ? 'courier' : 'customer'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveUid) return;
    setSaving(true);
    setError(null);
    try {
      await updateUserProfile(effectiveUid, {
        fullName,
        phone,
        role: isAdmin && !demoPersonaId ? 'admin' : role,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.profileUpdateErr);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{t.profileModalTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wallet & Account Summary Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Wallet className="w-4 h-4 text-blue-700 shrink-0" />
            <span>{t.profileWallet}</span>
          </div>
          <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
            {formatTRY(userProfile?.walletBalance ?? 0, lang)}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="text-xs font-semibold text-slate-700 block">
              {t.profileFullName}
            </label>
            <input
              id="profile-name"
              required
              minLength={2}
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="text-xs font-semibold text-slate-700 block">
              {t.profilePhone}
            </label>
            <input
              id="profile-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+90 532 000 00 00"
              maxLength={24}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          {!isAdmin && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 block">
                {t.profileDefaultRole}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['customer', 'courier'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                      role === r
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {r === 'customer' ? t.roleCustomer : t.roleCourier}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
