/**
 * CouponConfig push-module contract (HIGH-2, wizard surface).
 *
 * The wizard edits the metadata mirror keys (`push_title`, `push_message`,
 * `push_expiry_reminder`, `push_reminder_*`) that the serializer folds into
 * the live notification contracts. This locks the reminder toggle
 * (`#push_expiry_reminder`, asserted by the SRS E2E suite) and the copy
 * seeding: enabling the reminder fills its copy with localized literal text —
 * never a raw i18n key, because the dispatch sends it verbatim.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import CouponConfig from '@/components/programs/configs/CouponConfig';

vi.mock('@/lib/api', () => ({
  programsApi: { list: vi.fn().mockResolvedValue({ data: { programs: [] } }) },
}));

afterEach(cleanup);

type Meta = Record<string, unknown>;

function renderConfig(initial: Meta = {}) {
  const calls: Array<Meta> = [];
  function Harness() {
    const [meta, setMeta] = React.useState<Meta>({
      discount_type: 'percentage',
      coupon_expiry: 'unlimited',
      ...initial,
    });
    return (
      <CouponConfig
        meta={meta}
        setMeta={(updater) => {
          const next = typeof updater === 'function' ? updater(meta) : updater;
          calls.push(next);
          setMeta(next);
        }}
      />
    );
  }
  render(
    <I18nProvider>
      <Harness />
    </I18nProvider>
  );
  return { calls };
}

describe('CouponConfig expiry reminder', () => {
  it('keeps the #push_expiry_reminder toggle contract', () => {
    renderConfig();
    const checkbox = document.getElementById('push_expiry_reminder') as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    expect(checkbox.checked).toBe(false);
    // The reminder copy editor is hidden until the reminder is enabled.
    expect(screen.queryByTestId('push-reminder-title-input')).toBeNull();
  });

  it('seeds the reminder copy with localized literal text on enable', () => {
    const { calls } = renderConfig();
    fireEvent.click(document.getElementById('push_expiry_reminder')!);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      push_expiry_reminder: true,
      push_reminder_title: '⏰ Tu cupón está por vencer',
      push_reminder_message: 'Úsalo antes de la fecha de vencimiento y no pierdas tu descuento.',
    });
    // Literal copy, not an i18n key: the dispatch sends it verbatim.
    expect(String(calls[0]!.push_reminder_title)).not.toContain('programs.couponConfig');
    expect(String(calls[0]!.push_reminder_message)).not.toContain('programs.couponConfig');
  });

  it('reveals the reminder copy editor and writes the mirror keys', () => {
    const { calls } = renderConfig({ push_expiry_reminder: true, push_reminder_title: 'A', push_reminder_message: 'B' });
    const title = screen.getByTestId('push-reminder-title-input') as HTMLInputElement;
    const message = screen.getByTestId('push-reminder-message-input') as HTMLTextAreaElement;
    expect(title.value).toBe('A');
    expect(message.value).toBe('B');

    fireEvent.change(title, { target: { value: 'Recordatorio' } });
    expect(calls[calls.length - 1]).toMatchObject({
      push_expiry_reminder: true,
      push_reminder_title: 'Recordatorio',
    });
  });

  it('does not overwrite existing reminder copy when re-enabled', () => {
    const { calls } = renderConfig({
      push_expiry_reminder: false,
      push_reminder_title: 'Propio',
      push_reminder_message: 'Cuerpo propio',
    });
    fireEvent.click(document.getElementById('push_expiry_reminder')!);
    expect(calls[0]).toMatchObject({
      push_expiry_reminder: true,
      push_reminder_title: 'Propio',
      push_reminder_message: 'Cuerpo propio',
    });
  });
});
