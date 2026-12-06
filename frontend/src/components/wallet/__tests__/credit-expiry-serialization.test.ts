/**
 * Credit-expiry metadata contract (HIGH-1).
 *
 * The studio's cashback credit-expiry editor used to be a dead store: nothing
 * consumed `cardTypeConfig.creditExpiry*`, so editing it in the designer never
 * changed program behavior. The serializer now maps it to the metadata-root
 * pair the backend reads (`credit_expiry_mode` / `credit_expiry_days`, see
 * cards.models) and back, and the wizard keeps its config-step metadata in
 * sync with the studio (last-edit-wins across both surfaces).
 */

import { describe, it, expect } from 'vitest';
import {
  buildWalletDesignMetadata,
  parseWalletDesignFromMetadata,
  mergeWizardMetaIntoCardTypeConfig,
  wizardMetaFromCardTypeConfig,
} from '@/components/wallet/serialization';
import { buildProgramCreatePayload } from '@/components/programs/createPayload';
import { makeDefaultStateFor } from '@/hooks/useWalletStudio';
import type { WalletPassStudioState } from '@/components/wallet/types/unified-state';
import type { CashbackCardConfig } from '@/components/wallet/types/card-type-config';

function cashbackState(cfg: Partial<CashbackCardConfig> = {}): WalletPassStudioState {
  const state = makeDefaultStateFor('cashback');
  return {
    ...state,
    id: 'ws-cb-1',
    name: 'CB Pass',
    cardTypeConfig: {
      ...(state.cardTypeConfig as CashbackCardConfig),
      ...cfg,
    } as WalletPassStudioState['cardTypeConfig'],
  };
}

describe('credit expiry metadata contract', () => {
  it('persists studio editor values as credit_expiry_mode/credit_expiry_days', () => {
    const meta = buildWalletDesignMetadata(
      cashbackState({ creditExpiryType: 'defined_at_issue', creditExpiryDays: 30 })
    );
    expect(meta.credit_expiry_mode).toBe('defined_at_issue');
    expect(meta.credit_expiry_days).toBe(30);
  });

  it('persists defined_period day counts unchanged', () => {
    const meta = buildWalletDesignMetadata(
      cashbackState({ creditExpiryType: 'defined_period', creditExpiryDays: 45 })
    );
    expect(meta.credit_expiry_mode).toBe('defined_period');
    expect(meta.credit_expiry_days).toBe(45);
  });

  it('persists unlimited as the legacy-compatible 0-day pair', () => {
    const meta = buildWalletDesignMetadata(
      cashbackState({ creditExpiryType: 'unlimited', creditExpiryDays: 365 })
    );
    expect(meta.credit_expiry_mode).toBe('unlimited');
    expect(meta.credit_expiry_days).toBe(0);
  });

  it('round-trips every mode through build → parse', () => {
    for (const cfg of [
      { creditExpiryType: 'unlimited' as const, creditExpiryDays: 365 },
      { creditExpiryType: 'defined_period' as const, creditExpiryDays: 45 },
      { creditExpiryType: 'defined_at_issue' as const, creditExpiryDays: 30 },
    ]) {
      const parsed = parseWalletDesignFromMetadata(buildWalletDesignMetadata(cashbackState(cfg)));
      expect(parsed.cardTypeConfig).toMatchObject({
        creditExpiryType: cfg.creditExpiryType,
        // 'unlimited' stores 0 days in metadata; the dormant UI value is the
        // default the editor falls back to when switching to a defined mode.
        creditExpiryDays: cfg.creditExpiryType === 'unlimited' ? 365 : cfg.creditExpiryDays,
      });
    }
  });

  it('restores legacy rows that only carry credit_expiry_days', () => {
    const legacyZero = buildWalletDesignMetadata(cashbackState());
    delete legacyZero.credit_expiry_mode;
    legacyZero.credit_expiry_days = 0;
    expect(parseWalletDesignFromMetadata(legacyZero).cardTypeConfig).toMatchObject({
      creditExpiryType: 'unlimited',
    });

    const legacyDays = buildWalletDesignMetadata(cashbackState());
    delete legacyDays.credit_expiry_mode;
    legacyDays.credit_expiry_days = 90;
    expect(parseWalletDesignFromMetadata(legacyDays).cardTypeConfig).toMatchObject({
      creditExpiryType: 'defined_period',
      creditExpiryDays: 90,
    });
  });

  it('lets the metadata-root pair win over a stale stored config (pre-fix rows)', () => {
    const meta = buildWalletDesignMetadata(
      cashbackState({ creditExpiryType: 'unlimited', creditExpiryDays: 365 })
    );
    // Simulate a row saved before the mapping existed: the root pair is the
    // contract the backend enforced, so it must win over the dead store value.
    meta.credit_expiry_mode = 'defined_period';
    meta.credit_expiry_days = 120;
    expect(parseWalletDesignFromMetadata(meta).cardTypeConfig).toMatchObject({
      creditExpiryType: 'defined_period',
      creditExpiryDays: 120,
    });
  });

  it('keeps the stored studio config when no root pair exists yet', () => {
    const meta = buildWalletDesignMetadata(
      cashbackState({ creditExpiryType: 'defined_at_issue', creditExpiryDays: 30 })
    );
    delete meta.credit_expiry_mode;
    delete meta.credit_expiry_days;
    expect(parseWalletDesignFromMetadata(meta).cardTypeConfig).toMatchObject({
      creditExpiryType: 'defined_at_issue',
      creditExpiryDays: 30,
    });
  });

  it('does not write credit expiry keys for other card types', () => {
    const meta = buildWalletDesignMetadata(makeDefaultStateFor('stamp'));
    expect(meta.credit_expiry_mode).toBeUndefined();
    expect(meta.credit_expiry_days).toBeUndefined();
  });
});

describe('wizard ↔ studio credit expiry sync', () => {
  it('folds config-step metadata into the studio config', () => {
    const merged = mergeWizardMetaIntoCardTypeConfig(cashbackState(), {
      credit_expiry_mode: 'defined_at_issue',
      credit_expiry_days: 30,
    });
    expect(merged.cardTypeConfig).toMatchObject({
      creditExpiryType: 'defined_at_issue',
      creditExpiryDays: 30,
    });
  });

  it('maps studio edits back to the metadata mirror keys', () => {
    expect(
      wizardMetaFromCardTypeConfig(
        cashbackState({ creditExpiryType: 'defined_period', creditExpiryDays: 14 })
      )
    ).toEqual({ credit_expiry_mode: 'defined_period', credit_expiry_days: 14 });
  });

  it('leaves non-cashback designs and keyless metadata untouched', () => {
    const stamp = makeDefaultStateFor('stamp');
    expect(mergeWizardMetaIntoCardTypeConfig(stamp, { credit_expiry_days: 10 })).toBe(stamp);
    // STP-02: the stamp mirror exposes only stamps_required (its own key).
    const stampCfg = stamp.cardTypeConfig as { stampsRequired: number };
    expect(wizardMetaFromCardTypeConfig(stamp)).toEqual({ stamps_required: stampCfg.stampsRequired });
    const design = cashbackState({ creditExpiryType: 'unlimited', creditExpiryDays: 365 });
    expect(mergeWizardMetaIntoCardTypeConfig(design, {})).toBe(design);
  });

  it('mirrors stamps_required between the wizard config step and the studio', () => {
    const stamp = makeDefaultStateFor('stamp');
    const merged = mergeWizardMetaIntoCardTypeConfig(stamp, { stamps_required: 12 });
    expect((merged.cardTypeConfig as { stampsRequired: number }).stampsRequired).toBe(12);
    expect(wizardMetaFromCardTypeConfig(merged)).toEqual({ stamps_required: 12 });
    // STP-02 ceiling: 30 stamps max, floored at 1.
    const capped = mergeWizardMetaIntoCardTypeConfig(stamp, { stamps_required: 45 });
    expect((capped.cardTypeConfig as { stampsRequired: number }).stampsRequired).toBe(30);
    const floored = mergeWizardMetaIntoCardTypeConfig(stamp, { stamps_required: -3 });
    expect((floored.cardTypeConfig as { stampsRequired: number }).stampsRequired).toBe(1);
    // Non-numeric metadata never patches the studio config.
    expect(mergeWizardMetaIntoCardTypeConfig(stamp, { stamps_required: 'ten' })).toBe(stamp);
  });
});

describe('program create payload credit expiry contract', () => {
  const form = {
    name: 'Cashback Test',
    internal_name: 'cb-test',
    card_type: 'cashback',
    description: '',
    background_color: '#1a1a2e',
    text_color: '#ffffff',
    logo_url: '',
    strip_image_url: '',
    icon_url: '',
    barcode_type: 'qr_code',
    locations: [],
  };

  it('writes the exact backend keys from the wizard config step', () => {
    const { payload } = buildProgramCreatePayload({
      form,
      meta: {
        credit_expiry_mode: 'defined_at_issue',
        credit_expiry_days: 30,
        form_fields: [],
      },
      walletDesign: cashbackState(),
      t: (key: string) => key,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(metadata.credit_expiry_mode).toBe('defined_at_issue');
    expect(metadata.credit_expiry_days).toBe(30);
    // The stored studio config must agree with the root pair.
    const studio = metadata.wallet_studio as { cardTypeConfig: Record<string, unknown> };
    expect(studio.cardTypeConfig).toMatchObject({
      creditExpiryType: 'defined_at_issue',
      creditExpiryDays: 30,
    });
  });

  it('keeps a later studio edit authoritative over earlier config-step values', () => {
    // The user configured 30 days on the config step, then changed the mode in
    // the designer: the wizard write-through updates the metadata mirrors, so
    // the payload reflects the LAST edit.
    const afterStudioEdit = wizardMetaFromCardTypeConfig(
      cashbackState({ creditExpiryType: 'unlimited', creditExpiryDays: 365 })
    );
    const { payload } = buildProgramCreatePayload({
      form,
      meta: {
        credit_expiry_mode: 'defined_at_issue',
        credit_expiry_days: 30,
        ...afterStudioEdit,
        form_fields: [],
      },
      walletDesign: cashbackState({ creditExpiryType: 'unlimited', creditExpiryDays: 365 }),
      t: (key: string) => key,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(metadata.credit_expiry_mode).toBe('unlimited');
    expect(metadata.credit_expiry_days).toBe(0);
  });
});
