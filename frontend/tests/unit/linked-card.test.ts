/**
 * Unit tests for the linked-card contract (CPN-03/04).
 *
 * Locks the three-key metadata block (`linked_card_id`/`linked_card_name`/
 * `linked_card_type`), its strict parsing, whole-block removal on clear, and
 * the "Type — Name" display convention.
 */
import { describe, it, expect } from 'vitest';
import {
  applyLinkedCardMeta,
  linkedCardDisplayName,
  parseLinkedCard,
  LINKED_CARD_META_KEYS,
} from '@/lib/linked-card';

const LINKED = { id: 'a-uuid', name: 'Cliente VIP', cardType: 'vip_membership' };

describe('parseLinkedCard', () => {
  it('reads a complete block', () => {
    expect(
      parseLinkedCard({
        linked_card_id: 'a-uuid',
        linked_card_name: ' Cliente VIP ',
        linked_card_type: 'vip_membership',
      })
    ).toEqual(LINKED);
  });

  it('returns null when the feature is absent', () => {
    expect(parseLinkedCard({})).toBeNull();
    expect(parseLinkedCard(null)).toBeNull();
    expect(parseLinkedCard(undefined)).toBeNull();
    expect(parseLinkedCard('nope' as unknown as Record<string, unknown>)).toBeNull();
  });

  it('returns null for partial or malformed blocks', () => {
    expect(parseLinkedCard({ linked_card_id: 'a-uuid' })).toBeNull();
    expect(
      parseLinkedCard({ linked_card_id: 'a-uuid', linked_card_name: 'Cliente VIP' })
    ).toBeNull();
    expect(
      parseLinkedCard({ linked_card_id: 'a-uuid', linked_card_name: '  ', linked_card_type: 'vip_membership' })
    ).toBeNull();
    expect(
      parseLinkedCard({ linked_card_id: 42, linked_card_name: 'X', linked_card_type: 'vip_membership' })
    ).toBeNull();
  });
});

describe('applyLinkedCardMeta', () => {
  it('writes the whole block and preserves unrelated keys', () => {
    const meta = applyLinkedCardMeta({ discount_value: 10 }, LINKED);
    expect(meta).toEqual({
      discount_value: 10,
      linked_card_id: 'a-uuid',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    });
  });

  it('removes every key of the block on clear', () => {
    const meta = applyLinkedCardMeta(
      { discount_value: 10, linked_card_id: 'a-uuid', linked_card_name: 'X', linked_card_type: 'vip_membership' },
      null
    );
    expect(meta).toEqual({ discount_value: 10 });
    for (const key of LINKED_CARD_META_KEYS) expect(key in meta).toBe(false);
  });

  it('round-trips through the parser', () => {
    expect(parseLinkedCard(applyLinkedCardMeta({}, LINKED))).toEqual(LINKED);
  });
});

describe('linkedCardDisplayName', () => {
  it('follows the "Type — Name" convention', () => {
    expect(linkedCardDisplayName(LINKED, 'Membresía VIP')).toBe('Membresía VIP — Cliente VIP');
  });

  it('falls back to the raw type then to the name alone', () => {
    expect(linkedCardDisplayName(LINKED, '')).toBe('vip_membership — Cliente VIP');
    expect(linkedCardDisplayName({ ...LINKED, name: '  ' }, 'Membresía VIP')).toBe('Membresía VIP');
  });
});
