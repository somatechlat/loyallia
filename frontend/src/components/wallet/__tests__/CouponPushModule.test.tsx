/**
 * Unit tests for the coupon push notification module (client spec:
 * "Notificación automática al guardar el cupón").
 *
 * Locks the module contract: verbatim help texts, enforced character limit
 * with live count, emoji support, and a save button that only claims
 * "saved" after a real commit to the card configuration.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { CouponTab } from '@/components/wallet/studio/tabs/CouponTab';
import { PUSH_MESSAGE_MAX_LENGTH } from '@/lib/push-notification-limits';
import type { CouponCardConfig } from '@/components/wallet/types/card-type-config';

afterEach(cleanup);

function makeConfig(pushMessage = ''): CouponCardConfig {
  return {
    cardType: 'coupon',
    discountType: 'percentage',
    discountValue: 10,
    usageLimitPerCustomer: 1,
    couponDescription: '',
    specialPromotionText: '',
    couponExpiry: 'unlimited',
    pushTitle: '',
    pushMessage,
    expiryReminder: false,
    expiryReminderTitle: '',
    expiryReminderMessage: '',
    cutLineStyle: 'dashed',
    discountBadgeStyle: 'pill',
    offerTag: '',
  };
}

function renderTab(config = makeConfig()) {
  const onChange = vi.fn();
  render(
    <I18nProvider>
      <CouponTab config={config} onChange={onChange} />
    </I18nProvider>
  );
  return { onChange };
}

describe('CouponTab push module', () => {
  it('renders the module title and the verbatim functional description', () => {
    renderTab();
    expect(screen.getByText('Notificación automática al guardar el cupón')).toBeTruthy();
    expect(
      screen.getByText(/Permite definir un mensaje de notificación push que el cliente recibirá/),
    ).toBeTruthy();
  });

  it('shows the verbatim help texts in the tooltips', () => {
    renderTab();
    const moduleEl = screen.getByTestId('coupon-push-module');
    fireEvent.click(within(moduleEl).getByRole('button', { name: 'Info: Notificación automática al guardar el cupón' }));
    expect(
      screen.getByText('Define el mensaje que recibirá el cliente cuando guarde este cupón en su wallet.'),
    ).toBeTruthy();
    fireEvent.click(within(moduleEl).getByRole('button', { name: 'Info: Mensaje push' }));
    expect(
      screen.getByText('Este mensaje se enviará automáticamente una sola vez cuando el cliente active el cupón.'),
    ).toBeTruthy();
  });

  it('enforces the push message limit and shows the live count', () => {
    renderTab();
    const input = screen.getByTestId('push-message-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'x'.repeat(PUSH_MESSAGE_MAX_LENGTH + 20) } });
    expect(input.value).toHaveLength(PUSH_MESSAGE_MAX_LENGTH);
    expect(input.maxLength).toBe(PUSH_MESSAGE_MAX_LENGTH);
    expect(screen.getByTestId('push-message-count').textContent).toContain(
      `${PUSH_MESSAGE_MAX_LENGTH}/${PUSH_MESSAGE_MAX_LENGTH}`,
    );
  });

  it('commits the draft to the config only when the save button is pressed', () => {
    const { onChange } = renderTab();
    const input = screen.getByTestId('push-message-input');
    fireEvent.change(input, { target: { value: 'Tu cupón ya está activo 🎉' } });
    // Editing alone must not write to the config.
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('push-message-dirty')).toBeTruthy();

    fireEvent.click(screen.getByTestId('push-message-save'));
    expect(onChange).toHaveBeenCalledWith({ pushMessage: 'Tu cupón ya está activo 🎉' });
    expect(screen.getByTestId('push-message-saved')).toBeTruthy();
    expect(screen.queryByTestId('push-message-dirty')).toBeNull();
  });

  it('disables the save button while there are no unsaved changes', () => {
    renderTab(makeConfig('Guardado'));
    expect((screen.getByTestId('push-message-save') as HTMLButtonElement).disabled).toBe(true);
  });

  it('inserts emojis into the draft through the emoji picker', () => {
    const { onChange } = renderTab();
    const messageInput = screen.getByTestId('push-message-input');
    const messageRow = messageInput.closest('div')!;
    fireEvent.click(within(messageRow).getByRole('button', { name: /emoji/i }));
    fireEvent.click(screen.getByText('🍕'));
    expect((screen.getByTestId('push-message-input') as HTMLInputElement).value).toBe('🍕');
    // Emoji is still a draft until saved.
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('push-message-save'));
    expect(onChange).toHaveBeenCalledWith({ pushMessage: '🍕' });
  });
});

describe('CouponTab push module — title and expiry reminder', () => {
  it('commits the push title together with the message in one patch', () => {
    const { onChange } = renderTab();
    fireEvent.change(screen.getByTestId('push-title-input'), { target: { value: '🎉 ¡Cupón guardado!' } });
    fireEvent.change(screen.getByTestId('push-message-input'), { target: { value: 'Disfruta tu beneficio' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('push-message-save'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({
      pushTitle: '🎉 ¡Cupón guardado!',
      pushMessage: 'Disfruta tu beneficio',
    });
  });

  it('commits only the fields that changed', () => {
    const { onChange } = renderTab(makeConfig('Guardado'));
    fireEvent.change(screen.getByTestId('push-title-input'), { target: { value: 'Solo título' } });
    fireEvent.click(screen.getByTestId('push-message-save'));
    expect(onChange).toHaveBeenCalledWith({ pushTitle: 'Solo título' });
  });

  it('enables the reminder with seeded copy and reveals its editor', () => {
    const { onChange } = renderTab();
    expect(screen.queryByTestId('push-reminder-title-input')).toBeNull();

    fireEvent.click(screen.getByTestId('push-expiry-reminder-toggle'));
    // The toggle is a mode switch: it commits at once and seeds the reminder
    // copy with real (editable) localized text — never a raw i18n key.
    expect(onChange).toHaveBeenCalledWith({
      expiryReminder: true,
      expiryReminderTitle: '⏰ Tu cupón está por vencer',
      expiryReminderMessage: 'Úsalo antes de la fecha de vencimiento y no pierdas tu descuento.',
    });
  });

  it('does not re-seed reminder copy that already exists', () => {
    const config = {
      ...makeConfig(),
      expiryReminder: false,
      expiryReminderTitle: 'Recordatorio propio',
      expiryReminderMessage: 'Cuerpo propio',
    };
    const { onChange } = renderTab(config);
    fireEvent.click(screen.getByTestId('push-expiry-reminder-toggle'));
    // Existing copy is preserved: the patch only flips the mode switch.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ expiryReminder: true });
  });

  it('edits the reminder copy as draft and saves it through the same button', () => {
    const config = { ...makeConfig(), expiryReminder: true };
    const { onChange } = renderTab(config);
    fireEvent.change(screen.getByTestId('push-reminder-title-input'), { target: { value: '⏰ Último día' } });
    fireEvent.change(screen.getByTestId('push-reminder-message-input'), { target: { value: 'Hoy vence tu cupón' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('push-message-dirty')).toBeTruthy();

    fireEvent.click(screen.getByTestId('push-message-save'));
    expect(onChange).toHaveBeenCalledWith({
      expiryReminderTitle: '⏰ Último día',
      expiryReminderMessage: 'Hoy vence tu cupón',
    });
    expect(screen.getByTestId('push-message-saved')).toBeTruthy();
    expect(screen.queryByTestId('push-message-dirty')).toBeNull();
  });
});
