/**
 * Tenant creation result banner — credentials delivery status (FIX C).
 *
 * Locks: the banner surfaces the backend `email_sent` flag truthfully (a
 * success note only when delivery is confirmed, an actionable warning when
 * the flag is false or missing), and "Reenviar credenciales" re-sends the
 * SAME temporary password through the reissue endpoint, reporting exactly
 * what the endpoint answered (never fabricating an email success).
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

import { I18nProvider, getNestedValue } from '@/lib/i18n';
import es from '@/lib/i18n/locales/es.json';
import centralizedApi from '@/lib/api';
import {
  CreationResultBanner,
  type TenantCreationResult,
} from '@/components/superadmin/tenants/CreationResultBanner';

vi.mock('@/lib/api', () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

const t = (key: string): string => getNestedValue(es as Record<string, unknown>, key);

function renderBanner(result: TenantCreationResult) {
  const onDismiss = vi.fn();
  render(
    <I18nProvider>
      <CreationResultBanner result={result} onDismiss={onDismiss} />
    </I18nProvider>,
  );
  return { onDismiss };
}

const base: TenantCreationResult = {
  tenant_id: 'tenant-1',
  owner_email: 'dueno@negocio.ec',
  temp_password: 'TempPass123456',
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('CreationResultBanner — delivery status', () => {
  it('shows the success note when the backend confirmed the email was sent', () => {
    renderBanner({ ...base, email_sent: true });
    expect(screen.getByTestId('creation-email-sent')).toBeDefined();
    expect(screen.getByText(t('superadmin.tenants.emailSentOk'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.emailSentFail'))).toBeNull();
  });

  it('shows an actionable warning when email_sent is false', () => {
    renderBanner({ ...base, email_sent: false });
    expect(screen.getByTestId('creation-email-failed')).toBeDefined();
    expect(screen.getByText(t('superadmin.tenants.emailSentFail'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.emailSentOk'))).toBeNull();
  });

  it('never fabricates success: a missing email_sent flag renders as a warning too', () => {
    renderBanner({ ...base });
    expect(screen.getByTestId('creation-email-failed')).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.emailSentOk'))).toBeNull();
  });
});

describe('CreationResultBanner — reissue credentials', () => {
  it('re-sends the SAME temporary password and reports a confirmed email delivery', async () => {
    (centralizedApi.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { success: true, email_sent: true },
    });
    renderBanner({ ...base, email_sent: false });

    fireEvent.click(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') }));

    await waitFor(() =>
      expect(centralizedApi.post).toHaveBeenCalledWith(
        '/api/v1/admin/tenants/reset-owner-password/',
        { tenant_id: 'tenant-1', new_password: 'TempPass123456' },
      ),
    );
    expect(await screen.findByText(t('superadmin.tenants.reissueEmailOk'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.reissueEmailFailed'))).toBeNull();
    expect(screen.queryByText(t('superadmin.tenants.reissueRequested'))).toBeNull();
  });

  it('has a loading state while the request is in flight', async () => {
    const gate = deferred<{ data: Record<string, unknown> }>();
    (centralizedApi.post as ReturnType<typeof vi.fn>).mockReturnValue(gate.promise);
    renderBanner({ ...base, email_sent: true });

    fireEvent.click(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: t('superadmin.tenants.reissueSending') })).toBeDefined(),
    );
    expect(screen.getByRole('button', { name: t('superadmin.tenants.reissueSending') })).toHaveProperty('disabled', true);

    gate.resolve({ data: { success: true, email_sent: true } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') })).toBeDefined(),
    );
  });

  it('surfaces a failure when the endpoint says the email was not sent', async () => {
    (centralizedApi.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { success: true, email_sent: false },
    });
    renderBanner({ ...base, email_sent: true });

    fireEvent.click(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') }));

    expect(await screen.findByText(t('superadmin.tenants.reissueEmailFailed'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.reissueEmailOk'))).toBeNull();
    expect(screen.queryByText(t('superadmin.tenants.reissueRequested'))).toBeNull();
  });

  it('falls back to a generic "solicitud enviada" when the response has no delivery status', async () => {
    (centralizedApi.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { success: true, message: 'Contraseña actualizada' },
    });
    renderBanner({ ...base, email_sent: true });

    fireEvent.click(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') }));

    expect(await screen.findByText(t('superadmin.tenants.reissueRequested'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.reissueEmailOk'))).toBeNull();
    expect(screen.queryByText(t('superadmin.tenants.reissueEmailFailed'))).toBeNull();
  });

  it('reports the failure when the request errors', async () => {
    (centralizedApi.post as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 500'));
    renderBanner({ ...base, email_sent: false });

    fireEvent.click(screen.getByRole('button', { name: t('superadmin.tenants.reissueBtn') }));

    expect(await screen.findByText(t('superadmin.tenants.reissueError'))).toBeDefined();
    expect(screen.queryByText(t('superadmin.tenants.reissueEmailOk'))).toBeNull();
    expect(centralizedApi.post).toHaveBeenCalledTimes(1);
  });

  it('offers no reissue without a temporary password to re-send', () => {
    renderBanner({ tenant_id: 'tenant-1', owner_email: 'dueno@negocio.ec', temp_password: '', email_sent: true });
    expect(screen.queryByRole('button', { name: t('superadmin.tenants.reissueBtn') })).toBeNull();
    expect(centralizedApi.post).not.toHaveBeenCalled();
  });
});
