'use client';
/**
 * Forced credential change screen (SEC).
 *
 * A user who still holds a temporary password (super-admin password reset,
 * team invite, tenant creation) is refused by the API on every surface until
 * the credential is replaced. This screen is the single, explicit place where
 * that happens: it states why access is limited, takes the temporary
 * password, and unlocks the panel on success.
 */
import { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useAuth } from '@/lib/auth';
import { authApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { PASSWORD_MIN_LENGTH } from '@/lib/password-policy';

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  describedBy?: string;
}) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className="input pr-10"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-describedby={describedBy}
        required
      />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 transition-colors"
        aria-label={visible ? t('auth.login.hidePassword') : t('auth.login.showPassword')}
      >
        {visible ? (
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        )}
      </button>
    </div>
  );
}

function ChangePasswordRequiredForm() {
  const { t } = useI18n();
  const router = useRouter();
  const { user, loading, refreshUser, logout } = useAuth();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // A visitor without a session has nothing to change — send them to sign in.
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (next.length < PASSWORD_MIN_LENGTH) {
      setFormError(t('auth.changePasswordRequired.error.tooShort', { min: PASSWORD_MIN_LENGTH }));
      return;
    }
    if (next !== confirm) {
      setFormError(t('auth.changePasswordRequired.error.mismatch'));
      return;
    }

    setSubmitting(true);
    try {
      await authApi.changePassword({ current_password: current, new_password: next });
      toast.success(t('auth.changePasswordRequired.toast.success'));
      await refreshUser();
      router.replace('/');
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { detail?: string; message?: string } } })
        ?.response?.data;
      // The server names the exact problem (wrong current password, policy…);
      // show it verbatim instead of a generic failure.
      const msg = data?.detail || data?.message || t('auth.changePasswordRequired.error.generic');
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div>
        <div className="w-12 h-12 mx-auto mb-3 bg-amber-50 dark:bg-amber-500/10 rounded-2xl flex items-center justify-center">
          <svg className="w-6 h-6 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-surface-900 dark:text-white text-center">
          {t('auth.changePasswordRequired.title')}
        </h2>
        <p className="text-surface-500 text-sm mt-2 text-center">
          {t('auth.changePasswordRequired.description')}
        </p>
      </div>

      <div>
        <label className="label" htmlFor="current-password">{t('auth.changePasswordRequired.currentLabel')}</label>
        <PasswordInput id="current-password" value={current} onChange={setCurrent} autoComplete="current-password" />
      </div>

      <div>
        <label className="label" htmlFor="new-password">{t('auth.changePasswordRequired.newLabel')}</label>
        <PasswordInput
          id="new-password"
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          describedBy="password-policy-hint"
        />
        <p id="password-policy-hint" className="text-xs text-surface-400 mt-1.5">
          {t('auth.changePasswordRequired.policyHint', { min: PASSWORD_MIN_LENGTH })}
        </p>
      </div>

      <div>
        <label className="label" htmlFor="confirm-password">{t('auth.changePasswordRequired.confirmLabel')}</label>
        <PasswordInput id="confirm-password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </div>

      {formError && (
        <p role="alert" className="text-sm text-red-500 text-center bg-red-50 dark:bg-red-900/20 rounded-xl p-3">
          {formError}
        </p>
      )}

      <button
        type="submit"
        id="save-new-password-btn"
        disabled={submitting}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        {submitting && <span className="spinner w-4 h-4" />}
        {t('auth.changePasswordRequired.submitButton')}
      </button>

      <div className="text-center space-y-2 pt-1">
        <p className="text-xs text-surface-400">{t('auth.changePasswordRequired.forgotHint')}</p>
        <div className="flex items-center justify-center gap-4 text-xs">
          <Link href="/forgot-password" className="text-brand-500 hover:underline font-medium">
            {t('auth.changePasswordRequired.forgotLink')}
          </Link>
          <span className="text-surface-300">|</span>
          <button type="button" onClick={() => logout()} className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-300">
            {t('auth.changePasswordRequired.logoutButton')}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function ChangePasswordRequiredPage() {
  return (
    <Suspense fallback={null}>
      <ChangePasswordRequiredForm />
    </Suspense>
  );
}
