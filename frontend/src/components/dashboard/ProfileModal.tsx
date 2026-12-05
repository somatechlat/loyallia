'use client';
import { useState } from 'react';
import { authApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { useI18n } from '@/lib/i18n';
import { PASSWORD_MIN_LENGTH } from '@/lib/password-policy';

/**
 * Props for the ProfileModal component.
 */
interface ProfileModalProps {
  /** Current user data */
  user: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    tenant_name: string;
    date_joined: string;
  };
  /** Callback to close the modal */
  onClose: () => void;
  /** Callback after profile is updated */
  onProfileUpdated: () => void;
}

/**
 * @description Modal for editing user profile and changing password.
 * @param {ProfileModalProps} props - Component props
 * @returns JSX.Element
 */
export default function ProfileModal({ user, onClose, onProfileUpdated }: ProfileModalProps) {
  const { t } = useI18n();

  const ROLE_LABELS: Record<string, string> = {
    OWNER: t('dashboard.profile.roleOwner'),
    MANAGER: t('dashboard.profile.roleManager'),
    STAFF: t('dashboard.profile.roleStaff'),
    SUPER_ADMIN: t('dashboard.profile.roleSuperAdmin'),
  };

  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const [saving, setSaving] = useState(false);
  const [showPwChange, setShowPwChange] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await authApi.updateProfile({ first_name: firstName, last_name: lastName });
      toast.success(t('dashboard.profile.updateSuccess'));
      onProfileUpdated();
    } catch {
      toast.error(t('dashboard.profile.updateError'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePw = async () => {
    if (!currentPw || !newPw || !confirmPw) {
      setPwError(t('dashboard.profile.passwordFieldsRequired'));
      return;
    }
    if (newPw.length < PASSWORD_MIN_LENGTH) {
      setPwError(t('dashboard.profile.passwordMinLengthError', { min: PASSWORD_MIN_LENGTH }));
      return;
    }
    if (newPw !== confirmPw) {
      setPwError(t('dashboard.profile.passwordMismatchError'));
      return;
    }
    setPwError('');
    setSavingPw(true);
    try {
      await authApi.changePassword({ current_password: currentPw, new_password: newPw });
      toast.success(t('dashboard.profile.passwordUpdateSuccess'));
      setShowPwChange(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch {
      toast.error(t('dashboard.profile.passwordCurrentError'));
    } finally {
      setSavingPw(false);
    }
  };

  const joined = new Date(user.date_joined).toLocaleDateString('es-EC', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
      <div className="bg-white dark:bg-surface-900 rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-600 to-indigo-600 px-6 py-5 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
            aria-label={t('common.close')}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
          </button>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold">
              {(user.first_name?.[0] || '').toUpperCase()}{(user.last_name?.[0] || '').toUpperCase()}
            </div>
            <div>
              <h2 id="profile-modal-title" className="text-lg font-bold">{user.first_name} {user.last_name}</h2>
              <p className="text-white/75 text-sm">{ROLE_LABELS[user.role] || user.role}</p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Editable fields */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.firstNameLabel')}</label>
              <input
                type="text"
                value={firstName}
                maxLength={100}
                onChange={(e) => setFirstName(e.target.value)}
                className="input w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.lastNameLabel')}</label>
              <input
                type="text"
                value={lastName}
                maxLength={100}
                onChange={(e) => setLastName(e.target.value)}
                className="input w-full"
              />
            </div>
          </div>

          {/* Read-only fields */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.emailLabel')}</label>
              <div className="text-sm text-surface-700 bg-surface-50 px-3 py-2 rounded-lg border border-surface-200 dark:border-surface-700 flex items-center gap-2">
                <svg className="w-4 h-4 text-surface-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                {user.email}
              </div>
            </div>
            {user.tenant_name && (
              <div>
                <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.businessLabel')}</label>
                <div className="text-sm text-surface-700 bg-surface-50 px-3 py-2 rounded-lg border border-surface-200 dark:border-surface-700">
                  {user.tenant_name}
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.registrationDateLabel')}</label>
              <div className="text-sm text-surface-700 bg-surface-50 px-3 py-2 rounded-lg border border-surface-200 dark:border-surface-700">
                {joined}
              </div>
            </div>
          </div>

          {/* Save profile button */}
          <button
            onClick={handleSaveProfile}
            disabled={saving || (firstName === user.first_name && lastName === user.last_name)}
            className="btn-primary w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? t('common.saving') : t('dashboard.profile.saveProfile')}
          </button>

          {/* Password change section */}
          <div className="border-t border-surface-200 dark:border-surface-700 pt-4">
            <button
              onClick={() => setShowPwChange(!showPwChange)}
              className="text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1.5 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
              {showPwChange ? t('dashboard.profile.cancelPasswordChange') : t('dashboard.profile.changePassword')}
            </button>

            {showPwChange && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.currentPasswordLabel')}</label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPw}
                      minLength={1}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      className="input w-full pr-10"
                      placeholder={t('profile.passwordPlaceholder')}
                    />
                    <button type="button" onClick={() => setShowCurrentPw(!showCurrentPw)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 transition-colors"
                      aria-label={showCurrentPw ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                      {showCurrentPw ? (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.newPasswordLabel')}</label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPw}
                      minLength={PASSWORD_MIN_LENGTH}
                      maxLength={128}
                      onChange={(e) => setNewPw(e.target.value)}
                      className="input w-full pr-10"
                      placeholder={t('dashboard.profile.newPasswordPlaceholder', { min: PASSWORD_MIN_LENGTH })}
                    />
                    <button type="button" onClick={() => setShowNewPw(!showNewPw)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 transition-colors"
                      aria-label={showNewPw ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                      {showNewPw ? (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-500 uppercase tracking-wide mb-1">{t('dashboard.profile.confirmPasswordLabel')}</label>
                  <input
                    type="password"
                    value={confirmPw}
                    onChange={(e) => { setConfirmPw(e.target.value); setPwError(''); }}
                    className="input w-full"
                    placeholder={t('dashboard.profile.confirmPasswordPlaceholder')}
                    maxLength={128}
                  />
                </div>
                {pwError && <p className="text-xs text-red-500">{pwError}</p>}
                <button
                  onClick={handleChangePw}
                  disabled={savingPw}
                  className="btn w-full justify-center bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-50"
                >
                  {savingPw ? t('common.saving') : t('dashboard.profile.updatePasswordButton')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
