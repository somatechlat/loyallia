/**
 * Forced credential change screen (SEC + UX).
 *
 * A flagged user (temporary password) must get one explicit screen that says
 * why access is limited and fixes it. These tests lock the clarity contract:
 * every failure names its exact cause, validation errors are inline (never a
 * dead end), and a successful change unlocks the panel through the same
 * session.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import ChangePasswordRequiredPage from '@/app/(auth)/change-password-required/page';

const replace = vi.fn();
const refreshUser = vi.fn();
const logout = vi.fn();
const changePassword = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, prefetch: vi.fn() }),
  usePathname: () => '/change-password-required',
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'dueno@negocio.com', must_change_password: true },
    loading: false,
    refreshUser,
    logout,
  }),
}));

vi.mock('@/lib/api', () => ({
  authApi: { changePassword: (...args: unknown[]) => changePassword(...args) },
}));

function renderPage() {
  return render(
    <I18nProvider>
      <ChangePasswordRequiredPage />
    </I18nProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe('change-password-required', () => {
  it('states why access is limited and what to do (no vague copy)', () => {
    renderPage();
    expect(screen.getByText('Cambia tu contraseña para continuar')).toBeTruthy();
    // The description explains the temporary credential AND the outcome.
    expect(screen.getByText(/contraseña actual es temporal/i)).toBeTruthy();
    expect(screen.getByText(/desbloquear el panel/i)).toBeTruthy();
    expect(screen.getByLabelText('Contraseña actual (temporal)')).toBeTruthy();
    expect(screen.getByLabelText('Contraseña nueva')).toBeTruthy();
    expect(screen.getByLabelText('Repite la contraseña nueva')).toBeTruthy();
  });

  it('refuses a short password inline and never calls the API', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Contraseña actual (temporal)'), { target: { value: 'Temporal-123!' } });
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'corta' } });
    fireEvent.change(screen.getByLabelText('Repite la contraseña nueva'), { target: { value: 'corta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña nueva' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('al menos 12 caracteres');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('flags a mismatch inline and never calls the API', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Contraseña actual (temporal)'), { target: { value: 'Temporal-123!' } });
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'NuevaClave-Segura-2026!' } });
    fireEvent.change(screen.getByLabelText('Repite la contraseña nueva'), { target: { value: 'OtraClave-Segura-2026!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña nueva' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('shows the server reason verbatim (e.g. wrong current password)', async () => {
    changePassword.mockRejectedValue({
      response: { status: 400, data: { detail: 'La contraseña actual es incorrecta.' } },
    });
    renderPage();
    fireEvent.change(screen.getByLabelText('Contraseña actual (temporal)'), { target: { value: 'Mala-Clave-123!' } });
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'NuevaClave-Segura-2026!' } });
    fireEvent.change(screen.getByLabelText('Repite la contraseña nueva'), { target: { value: 'NuevaClave-Segura-2026!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña nueva' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña actual es incorrecta.');
  });

  it('unlocks the panel on success through the same session', async () => {
    changePassword.mockResolvedValue({ data: { success: true } });
    refreshUser.mockResolvedValue({ id: 'u1', must_change_password: false });
    renderPage();
    fireEvent.change(screen.getByLabelText('Contraseña actual (temporal)'), { target: { value: 'Temporal-123!' } });
    fireEvent.change(screen.getByLabelText('Contraseña nueva'), { target: { value: 'NuevaClave-Segura-2026!' } });
    fireEvent.change(screen.getByLabelText('Repite la contraseña nueva'), { target: { value: 'NuevaClave-Segura-2026!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña nueva' }));

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        current_password: 'Temporal-123!',
        new_password: 'NuevaClave-Segura-2026!',
      });
    });
    await waitFor(() => expect(refreshUser).toHaveBeenCalled());
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  it('offers the email recovery and sign-out actions', () => {
    renderPage();
    expect(screen.getByText('¿No recuerdas tu contraseña temporal?')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Solicita una nueva por correo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });
});
