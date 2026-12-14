/**
 * Password-reset link lifecycle (clarity contract).
 *
 * When the server rejects a reset link (expired, already used), the form can
 * never succeed again — the page must say what happened and offer the recovery
 * action, not leave a toast over a dead form. A successful reset states the
 * outcome and the next step.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import ResetPasswordPage from '@/app/(auth)/reset-password/page';

const fetchMock = vi.fn();

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('uid=dWlk&token=abc123'),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  // jsdom has no HTMLFormElement.requestSubmit in this environment.
  HTMLFormElement.prototype.requestSubmit = function () {
    this.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  };
});

afterEach(cleanup);

function renderPage() {
  return render(
    <I18nProvider>
      <ResetPasswordPage />
    </I18nProvider>
  );
}

describe('reset-password link lifecycle', () => {
  it('shows the explicit recovery screen when the server rejects the link', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 400, json: () => Promise.resolve({ detail: 'x' }) });
    renderPage();

    fireEvent.change(screen.getByLabelText(/nueva contraseña/i), {
      target: { value: 'NuevaClave-Segura-2026!' },
    });
    fireEvent.change(screen.getByLabelText(/repite|confirm/i), {
      target: { value: 'NuevaClave-Segura-2026!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /restablecer|actualizar|guardar/i }));

    await waitFor(() =>
      expect(screen.getByText('El enlace ya no es válido')).toBeTruthy()
    );
    // Why it failed AND what to do next.
    expect(screen.getByText(/puede haber expirado o haberse usado antes/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Solicitar nuevo enlace' })).toBeTruthy();
  });

  it('states the outcome and next step after a successful reset', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ success: true }) });
    renderPage();

    fireEvent.change(screen.getByLabelText(/nueva contraseña/i), {
      target: { value: 'NuevaClave-Segura-2026!' },
    });
    fireEvent.change(screen.getByLabelText(/repite|confirm/i), {
      target: { value: 'NuevaClave-Segura-2026!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /restablecer|actualizar|guardar/i }));

    await waitFor(() => expect(screen.getByText('Contraseña actualizada')).toBeTruthy());
    expect(screen.getByText(/Ya puedes iniciar sesión con tu contraseña nueva/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeTruthy();
  });
});
