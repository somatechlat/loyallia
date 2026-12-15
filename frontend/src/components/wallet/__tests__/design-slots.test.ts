/**
 * Design-slot resolution — the WD-5 blank rule and the WD §7.1 pill/hero
 * order. These resolvers are the single source every preview surface renders
 * from and the contract the export builders mirror
 * (`backend/apps/customers/pass_engine/preview_slots.py`); pinning them here
 * pins preview = exported bytes.
 */
import { describe, it, expect } from 'vitest';
import {
  resolvePillSlot,
  isBlankField,
  resolveFieldDisplay,
  firstNonBlankField,
} from '@/components/wallet/utils/design-slots';
import { resolveHeroMetric, resolveCustomerCode } from '@/components/wallet/utils/hero-metric';
import type { CardTypeConfig } from '@/components/wallet/types/card-type-config';

const t = (key: string) => key; // label KEYS are pinned; i18n owns the strings
const ctx = { last_message: '', customer_name: 'Ana Ruiz', referral_code: '' };

const stampConfig = {
  cardType: 'stamp',
  stampsRequired: 10,
  stampsAtIssue: 3,
} as unknown as CardTypeConfig;

describe('design-slots — WD-5 blank rule (the export parity target)', () => {
  it('blank means the RESOLVED value is blank — a token with no data is empty', () => {
    expect(isBlankField('{{pass.last_message}}', ctx)).toBe(true);
    expect(isBlankField('   ', ctx)).toBe(true);
    expect(isBlankField(undefined, ctx)).toBe(true);
    expect(isBlankField('{{customer.name}}', ctx)).toBe(false);
    expect(isBlankField('Ana', ctx)).toBe(false);
  });

  it('resolves tokens exactly like the previews and the export — never raw', () => {
    expect(resolveFieldDisplay('{{customer.name}}', 'text', ctx)).toBe('Ana Ruiz');
    expect(resolveFieldDisplay('{{pass.last_message}}', 'text', ctx)).toBe('');
    expect(resolveFieldDisplay('{{customer.name}}', 'text', ctx)).not.toContain('{{');
  });

  it('firstNonBlankField picks the first field that would actually render', () => {
    // The hero callers all pass the design fields through this filter —
    // "first primary field" means the first NON-BLANK one (WD-5), and the
    // export mirrors the same order (preview_slots.first_non_blank_field).
    const fields = [
      { id: 'a', value: '' },
      { id: 'b', value: '{{pass.last_message}}' }, // resolves to no data → omitted
      { id: 'c', value: 'Real' },
      { id: 'd', value: 'También real' },
    ];
    expect(firstNonBlankField(fields, ctx)?.id).toBe('c');
    expect(firstNonBlankField(fields.slice(0, 2), ctx)).toBeUndefined();
    expect(firstNonBlankField(undefined, ctx)).toBeUndefined();
  });
});

describe('resolvePillSlot — WD §7.1 header badge order', () => {
  it('the design\'s own non-blank header field is the pill', () => {
    expect(
      resolvePillSlot([{ label: 'Cliente', value: '{{customer.name}}' }], 'stamp', stampConfig, ctx, t)
    ).toEqual({ label: 'Cliente', value: 'Ana Ruiz' });
  });

  it('blank fields are omitted before the slot assigns — the next field wins', () => {
    // "First header-group field" means the first one that actually RENDERS:
    // a blank field ceases to exist (WD-5), exactly as the export omits it.
    expect(
      resolvePillSlot(
        [
          { label: 'Mensaje', value: '{{pass.last_message}}' },
          { label: 'Estado', value: 'ACTIVA' },
        ],
        'stamp', stampConfig, ctx, t
      )
    ).toEqual({ label: 'Estado', value: 'ACTIVA' });
  });

  it('no design field → the cardTypeConfig status, labelled to mean exactly it', () => {
    expect(resolvePillSlot(undefined, 'stamp', stampConfig, ctx, t)).toEqual({
      label: 'wallet.preview.defaultHeader.stamp',
      value: '3 / 10',
    });
  });

  it('nothing real → the pill is omitted, never invented', () => {
    expect(resolvePillSlot(undefined, 'gift_certificate', undefined, ctx, t)).toBeUndefined();
    expect(resolvePillSlot(undefined, 'stamp', undefined, ctx, t)).toBeUndefined();
  });
});

describe('resolveHeroMetric — WD §7.1 hero order', () => {
  it('the design\'s own primary field is the hero when its resolved value is real', () => {
    expect(
      resolveHeroMetric('stamp', stampConfig, ctx, t, {
        label: 'Cliente', value: '{{customer.name}}', dataType: 'text',
      })
    ).toEqual({ label: 'Cliente', value: 'Ana Ruiz' });
  });

  it('a blank-resolved primary field falls through to the derived metric', () => {
    expect(
      resolveHeroMetric('stamp', stampConfig, ctx, t, {
        label: 'Mensaje', value: '{{pass.last_message}}', dataType: 'text',
      })
    ).toEqual({ label: 'wallet.preview.stampAccumulated', value: '3 / 10' });
  });

  it('no config → no derived hero: omitted, never invented', () => {
    expect(resolveHeroMetric('stamp', undefined, ctx, t)).toBeUndefined();
    expect(resolveHeroMetric('cashback', undefined, ctx, t)).toBeUndefined();
    expect(resolveHeroMetric('multipass', undefined, ctx, t)).toBeUndefined();
    expect(resolveHeroMetric('gift_certificate', stampConfig, ctx, t)).toBeUndefined();
  });

  it('referral/affiliate heroes are the customer\'s real code or nothing', () => {
    expect(resolveHeroMetric('referral_pass', undefined, ctx, t)).toBeUndefined();
    expect(
      resolveHeroMetric('referral_pass', undefined, { ...ctx, referral_code: 'REF-ANA-042' }, t)
    ).toEqual({ label: 'wallet.preview.referralCode', value: 'REF-ANA-042' });
    expect(resolveHeroMetric('affiliate', undefined, ctx, t)).toBeUndefined();
    expect(
      resolveHeroMetric('affiliate', undefined, { ...ctx, affiliate_code: 'AFI-77' }, t)
    ).toEqual({ label: 'wallet.preview.affiliateCode', value: 'AFI-77' });
  });

  it('a generation pattern seeded into ctx never becomes the hero (WD-5 strict code sourcing)', () => {
    const refCfg = { cardType: 'referral_pass', referralCodePattern: 'REF-{name}-{number}' } as unknown as CardTypeConfig;
    // buildContext seeds ctx.referral_code with the pattern; it is a format,
    // not a code — the hero must omit rather than print braces.
    expect(
      resolveHeroMetric('referral_pass', refCfg, { ...ctx, referral_code: 'REF-{name}-{number}' }, t)
    ).toBeUndefined();
    const affCfg = { cardType: 'affiliate', affiliateCodePattern: 'AFI-{number}' } as unknown as CardTypeConfig;
    expect(
      resolveHeroMetric('affiliate', affCfg, { ...ctx, affiliate_code: 'AFI-{number}' }, t)
    ).toBeUndefined();
    // The customer's real code still wins when the pattern is configured.
    expect(
      resolveHeroMetric('referral_pass', refCfg, { ...ctx, referral_code: 'REF-ANA-042' }, t)
    ).toEqual({ label: 'wallet.preview.referralCode', value: 'REF-ANA-042' });
  });
});

describe('resolveCustomerCode — WD-5 strict code sourcing', () => {
  it('keeps the real code and screens out blank values and the generation pattern', () => {
    expect(resolveCustomerCode('REF-ANA-042', 'REF-{name}-{number}')).toBe('REF-ANA-042');
    expect(resolveCustomerCode('REF-{name}-{number}', 'REF-{name}-{number}')).toBeUndefined();
    expect(resolveCustomerCode('', 'REF-{name}-{number}')).toBeUndefined();
    expect(resolveCustomerCode(undefined, undefined)).toBeUndefined();
    // Trimmed like the export's `_real_code` (preview_slots.py) — the hero
    // value is byte-identical on both sides.
    expect(resolveCustomerCode('  AFI-77  ', 'AFI-{number}')).toBe('AFI-77');
  });
});
