/**
 * Tenant creation result banner (superadmin).
 *
 * Surfaces exactly what the backend reported about the owner-credentials
 * delivery (`email_sent`): a success note only when delivery is confirmed and
 * an actionable warning when it failed or is unknown — never a fabricated
 * success. "Reenviar credenciales" re-sends the SAME temporary password
 * through the existing reissue endpoint (the owner's credentials never
 * change) and reports precisely what the endpoint answered.
 */

'use client';

import React, { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import centralizedApi from '@/lib/api';

export interface TenantCreationResult {
  tenant_id?: string;
  owner_email?: string;
  temp_password?: string;
  /** Delivery status of the owner credentials email (backend `email_sent`). */
  email_sent?: boolean;
}

/** Outcome of a "Reenviar credenciales" request. */
type ReissueState =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'sent' } // endpoint confirmed the email went out
  | { status: 'requested' } // accepted; delivery not confirmed either way
  | { status: 'email_failed' } // accepted, but the email did not go out
  | { status: 'error' };

const REISSUE_MESSAGES: Record<Exclude<ReissueState['status'], 'idle' | 'sending'>, string> = {
  sent: 'superadmin.tenants.reissueEmailOk',
  requested: 'superadmin.tenants.reissueRequested',
  email_failed: 'superadmin.tenants.reissueEmailFailed',
  error: 'superadmin.tenants.reissueError',
};

export function CreationResultBanner({
  result,
  onDismiss,
}: {
  result: TenantCreationResult;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const [reissue, setReissue] = useState<ReissueState>({ status: 'idle' });

  // The reissue endpoint sets a password: only offer it while we still hold
  // the temporary password and the tenant to reissue for. Never generate a
  // credential client-side.
  const canReissue = Boolean(result.tenant_id && result.temp_password);

  const handleReissue = async () => {
    if (!canReissue || reissue.status === 'sending') return;
    setReissue({ status: 'sending' });
    try {
      const res = await centralizedApi.post('/api/v1/admin/tenants/reset-owner-password/', {
        tenant_id: result.tenant_id,
        new_password: result.temp_password,
      });
      const sent = (res?.data as { email_sent?: unknown } | undefined)?.email_sent;
      if (sent === true) setReissue({ status: 'sent' });
      else if (sent === false) setReissue({ status: 'email_failed' });
      else setReissue({ status: 'requested' });
    } catch {
      setReissue({ status: 'error' });
    }
  };

  return (
    <div data-testid="tenant-creation-banner" className="bg-brand-50 border border-brand-200 rounded-2xl p-6 shadow-sm">
      <h3 className="text-lg font-bold text-brand-900 mb-2">{t('superadmin.tenants.tenantCreated')}</h3>
      <div className="bg-white dark:bg-surface-900 rounded-xl p-4 border border-brand-100 font-mono text-sm space-y-2">
        <p><span className="font-bold text-surface-500">{t('superadmin.tenants.tenantId')}</span> {result.tenant_id}</p>
        <p><span className="font-bold text-surface-500">{t('superadmin.tenants.emailOwner')}</span> {result.owner_email}</p>
        <p><span className="font-bold text-surface-500">{t('superadmin.tenants.tempPassword')}</span> <span className="bg-brand-100 text-brand-800 px-2 py-0.5 rounded">{result.temp_password}</span></p>
      </div>

      {result.email_sent === true ? (
        <p data-testid="creation-email-sent" className="mt-3 text-sm text-green-700 dark:text-green-400">
          {t('superadmin.tenants.emailSentOk')}
        </p>
      ) : (
        <p data-testid="creation-email-failed" className="mt-3 text-sm text-amber-700 dark:text-amber-400">
          {t('superadmin.tenants.emailSentFail')}
        </p>
      )}

      {canReissue && (
        <div className="mt-3">
          <button
            type="button"
            onClick={handleReissue}
            disabled={reissue.status === 'sending'}
            className="px-3 py-1.5 rounded-lg border border-brand-300 bg-white text-sm font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {reissue.status === 'sending' ? t('superadmin.tenants.reissueSending') : t('superadmin.tenants.reissueBtn')}
          </button>
        </div>
      )}
      {reissue.status !== 'idle' && reissue.status !== 'sending' && (
        <p
          aria-live="polite"
          data-testid="creation-reissue-status"
          className={
            reissue.status === 'sent'
              ? 'mt-2 text-sm text-green-700 dark:text-green-400'
              : reissue.status === 'error' || reissue.status === 'email_failed'
                ? 'mt-2 text-sm text-red-600 dark:text-red-400'
                : 'mt-2 text-sm text-surface-600 dark:text-surface-400'
          }
        >
          {t(REISSUE_MESSAGES[reissue.status])}
        </p>
      )}

      <button onClick={onDismiss} className="mt-3 text-sm text-brand-600 hover:text-brand-800 font-medium">{t('common.close')}</button>
    </div>
  );
}
