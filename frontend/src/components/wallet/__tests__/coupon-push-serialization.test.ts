/**
 * Coupon push notification metadata contract (HIGH-2).
 *
 * The coupon push module used to be a store-and-forget surface: its copy was
 * persisted to metadata root keys (`push_title`, `push_message`,
 * `push_expiry_reminder`) and never reached any notification pipeline. The
 * serializer now derives the live backend contracts from the canonical studio
 * config:
 *
 *   - `wallet_settings.notifications.onEnroll` — the "coupon saved" push
 *     (`_schedule_enroll_notification` consumes this on enroll);
 *   - a hidden beforeExpiry field in `wallet_studio.fields` — consumed by the
 *     `dispatch_expiry_warning_notifications` beat job (3-day window).
 */

import { describe, it, expect } from 'vitest';
import {
  COUPON_EXPIRY_REMINDER_FIELD_ID,
  buildWalletDesignMetadata,
  parseWalletDesignFromMetadata,
  mergeWizardMetaIntoCardTypeConfig,
  wizardMetaFromCardTypeConfig,
} from '@/components/wallet/serialization';
import { getDefaultProgramNotifications } from '@/components/wallet/types/wallet-settings';
import { makeDefaultStateFor } from '@/hooks/useWalletStudio';
import type { WalletPassStudioState } from '@/components/wallet/types/unified-state';
import type { CouponCardConfig } from '@/components/wallet/types/card-type-config';

interface GoogleMessageField {
  id: string;
  showOnApple: boolean;
  showOnGoogle: boolean;
  notifications?: {
    googleMessage?: {
      enabled: boolean;
      header: string;
      body: string;
      trigger: string;
      daysBeforeExpiry?: number;
    };
  };
}

function couponState(cfg: Partial<CouponCardConfig> = {}): WalletPassStudioState {
  const state = makeDefaultStateFor('coupon');
  return {
    ...state,
    id: 'ws-cpn-1',
    name: 'CPN Pass',
    cardTypeConfig: {
      ...(state.cardTypeConfig as CouponCardConfig),
      ...cfg,
    } as WalletPassStudioState['cardTypeConfig'],
  };
}

function reminderField(meta: Record<string, unknown>): GoogleMessageField | undefined {
  const studio = meta.wallet_studio as { fields: GoogleMessageField[] };
  return studio.fields.find((f) => f.id === COUPON_EXPIRY_REMINDER_FIELD_ID);
}

describe('coupon push → onEnroll contract', () => {
  it('derives the enroll notification from the coupon push module copy', () => {
    const meta = buildWalletDesignMetadata(
      couponState({ pushTitle: '🎉 ¡Cupón guardado!', pushMessage: 'Disfruta 10% de descuento' })
    );
    const settings = (meta.wallet_settings as { notifications: Record<string, unknown> }).notifications;
    expect(settings.onEnroll).toMatchObject({
      enabled: true,
      header: '🎉 ¡Cupón guardado!',
      message: 'Disfruta 10% de descuento',
    });
  });

  it('leaves the enroll event disabled when the module copy is empty and the panel is off', () => {
    const meta = buildWalletDesignMetadata(couponState());
    const settings = (meta.wallet_settings as { notifications: Record<string, unknown> }).notifications;
    expect(settings.onEnroll).toMatchObject({ enabled: false, header: '', message: '' });
  });

  it('keeps the panel opt-in working without any coupon copy', () => {
    const state = couponState();
    state.programNotifications = {
      ...getDefaultProgramNotifications(),
      onEnroll: { ...getDefaultProgramNotifications().onEnroll, enabled: true, message: 'Panel copy' },
    };
    const meta = buildWalletDesignMetadata(state);
    const settings = (meta.wallet_settings as { notifications: Record<string, unknown> }).notifications;
    expect(settings.onEnroll).toMatchObject({ enabled: true, header: '', message: 'Panel copy' });
  });

  it('enables the enroll notification as soon as any module copy exists', () => {
    const meta = buildWalletDesignMetadata(couponState({ pushMessage: 'Solo mensaje' }));
    const settings = (meta.wallet_settings as { notifications: Record<string, unknown> }).notifications;
    expect(settings.onEnroll).toMatchObject({ enabled: true, header: '', message: 'Solo mensaje' });
  });

  it('never exports raw catalog keys as push copy', () => {
    const state = couponState();
    state.programNotifications = getDefaultProgramNotifications();
    const meta = buildWalletDesignMetadata(state);
    const settings = (meta.wallet_settings as { notifications: Record<string, unknown> }).notifications;
    const enroll = settings.onEnroll as { header: string; message: string };
    // Defaults hold catalog keys for display; the export must send empty copy
    // so the backend resolves its own localized templates.
    expect(enroll.message).toBe('');
    expect(JSON.stringify(settings)).not.toContain('wallet.studio.programNotifications');
  });
});

describe('coupon expiry reminder → beforeExpiry contract', () => {
  it('writes the hidden reminder field with the exact dispatch contract', () => {
    const meta = buildWalletDesignMetadata(
      couponState({
        expiryReminder: true,
        expiryReminderTitle: '⏰ Tu cupón está por vencer',
        expiryReminderMessage: 'Úsalo antes de la fecha de vencimiento.',
      })
    );
    const field = reminderField(meta);
    expect(field).toMatchObject({
      id: COUPON_EXPIRY_REMINDER_FIELD_ID,
      showOnApple: false,
      showOnGoogle: false,
    });
    expect(field?.notifications?.googleMessage).toEqual({
      enabled: true,
      header: '⏰ Tu cupón está por vencer',
      body: 'Úsalo antes de la fecha de vencimiento.',
      trigger: 'beforeExpiry',
      daysBeforeExpiry: 3,
    });
  });

  it('omits the hidden field entirely when the reminder is off', () => {
    const meta = buildWalletDesignMetadata(couponState({ expiryReminder: false }));
    expect(reminderField(meta)).toBeUndefined();
  });

  it('strips a stale hidden field copy and regenerates it from the config', () => {
    const state = couponState({ expiryReminder: true, expiryReminderTitle: 'A', expiryReminderMessage: 'B' });
    const meta = buildWalletDesignMetadata(state);
    const studio = meta.wallet_studio as { fields: GoogleMessageField[] };
    // Simulate hand-edited metadata with a duplicated stale artifact.
    studio.fields = [...studio.fields, { ...studio.fields[0]!, id: COUPON_EXPIRY_REMINDER_FIELD_ID }];
    const rebuilt = buildWalletDesignMetadata(parseWalletDesignFromMetadata(meta));
    expect(
      (rebuilt.wallet_studio as { fields: GoogleMessageField[] }).fields.filter(
        (f) => f.id === COUPON_EXPIRY_REMINDER_FIELD_ID
      )
    ).toHaveLength(1);
  });

  it('round-trips without leaking the hidden field into studio state', () => {
    const parsed = parseWalletDesignFromMetadata(
      buildWalletDesignMetadata(
        couponState({ expiryReminder: true, expiryReminderTitle: 'A', expiryReminderMessage: 'B' })
      )
    );
    expect(parsed.fields.some((f) => f.id === COUPON_EXPIRY_REMINDER_FIELD_ID)).toBe(false);
    expect(parsed.cardTypeConfig).toMatchObject({
      expiryReminder: true,
      expiryReminderTitle: 'A',
      expiryReminderMessage: 'B',
    });
  });
});

describe('coupon push mirrors (wizard ↔ studio)', () => {
  it('mirrors the module copy at the metadata root for review and legacy readers', () => {
    const meta = buildWalletDesignMetadata(
      couponState({
        pushTitle: 'Título',
        pushMessage: 'Mensaje',
        expiryReminder: true,
        expiryReminderTitle: 'RT',
        expiryReminderMessage: 'RM',
      })
    );
    expect(meta).toMatchObject({
      push_title: 'Título',
      push_message: 'Mensaje',
      push_expiry_reminder: true,
      push_reminder_title: 'RT',
      push_reminder_message: 'RM',
    });
  });

  it('folds wizard metadata into the studio config and back', () => {
    const merged = mergeWizardMetaIntoCardTypeConfig(couponState(), {
      push_title: 'Wizard title',
      push_message: 'Wizard message',
      push_expiry_reminder: true,
      push_reminder_title: 'WRM title',
      push_reminder_message: 'WRM body',
    });
    expect(merged.cardTypeConfig).toMatchObject({
      pushTitle: 'Wizard title',
      pushMessage: 'Wizard message',
      expiryReminder: true,
      expiryReminderTitle: 'WRM title',
      expiryReminderMessage: 'WRM body',
    });
    expect(wizardMetaFromCardTypeConfig(merged)).toMatchObject({
      push_title: 'Wizard title',
      push_message: 'Wizard message',
      push_expiry_reminder: true,
      push_reminder_title: 'WRM title',
      push_reminder_message: 'WRM body',
    });
  });

  it('resurrects legacy root copy into empty studio config values (store-and-forget fix)', () => {
    const meta = buildWalletDesignMetadata(couponState());
    meta.push_title = 'Legacy title';
    meta.push_message = 'Legacy message';
    meta.push_expiry_reminder = true;
    meta.push_reminder_title = 'Legacy reminder title';
    meta.push_reminder_message = 'Legacy reminder body';
    expect(parseWalletDesignFromMetadata(meta).cardTypeConfig).toMatchObject({
      pushTitle: 'Legacy title',
      pushMessage: 'Legacy message',
      expiryReminder: true,
      expiryReminderTitle: 'Legacy reminder title',
      expiryReminderMessage: 'Legacy reminder body',
    });
  });

  it('does not clobber newer studio edits with legacy root copy', () => {
    const meta = buildWalletDesignMetadata(
      couponState({ pushTitle: 'Studio title', pushMessage: 'Studio message' })
    );
    meta.push_title = 'Older root copy';
    meta.push_message = 'Older root message';
    expect(parseWalletDesignFromMetadata(meta).cardTypeConfig).toMatchObject({
      pushTitle: 'Studio title',
      pushMessage: 'Studio message',
    });
  });
});
