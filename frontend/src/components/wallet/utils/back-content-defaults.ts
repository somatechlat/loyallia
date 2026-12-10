/**
 * Default back-of-pass content per card type.
 *
 * SRS-008 Section 7 — Every pass should include terms, contact, and rules
 * by default. Users can edit or remove them.
 */

import type { BackField, BackContent } from '@/components/wallet/types/unified-state';
import type { CardType } from '@/components/wallet/types/unified-state';

function makeBackField(label: string, value: string, id?: string): BackField {
  return {
    id: id || `back-${crypto.randomUUID()}`,
    label,
    value,
    isLink: false,
    order: 0,
  };
}

/**
 * Drop unfinished back links (no label and no URL, or a bare scheme such as
 * `mailto:`) so previews never render raw junk rows.
 *
 * @param {Array<{label?: string; url?: string}>} [links] - Candidate links
 * @returns {Array<{label?: string; url?: string}>} Links with real content
 */
export function visibleBackLinks<T extends { label?: string; url?: string }>(links: T[] | undefined): T[] {
  return (links ?? []).filter((l) => {
    const label = (l.label ?? '').trim();
    const url = (l.url ?? '').trim();
    if (!label && !url) return false;
    if (/^(mailto:|tel:|https?:\/\/)$/i.test(url)) return false;
    return true;
  });
}

const TERMS_LABEL = '';
const CONTACT_LABEL = '';
const RULES_LABEL = '';

const DEFAULT_TERMS = '';
const DEFAULT_CONTACT = '';

const CARD_TYPE_RULES: Record<CardType, string> = {
  stamp: '',
  cashback: '',
  coupon: '',
  affiliate: '',
  discount: '',
  gift_certificate: '',
  vip_membership: '',
  corporate_discount: '',
  referral_pass: '',
  multipass: '',
};

/**
 * Generate default back content for a given card type.
 * Returns terms, contact, rules, website link, and privacy link.
 */
export function getDefaultBackContent(cardType: CardType): BackContent {
  const rules = CARD_TYPE_RULES[cardType] || CARD_TYPE_RULES.stamp;

  return {
    fields: [
      makeBackField(RULES_LABEL, rules, `back-rules-${cardType}`),
      makeBackField(TERMS_LABEL, DEFAULT_TERMS, `back-terms-${cardType}`),
      makeBackField(CONTACT_LABEL, DEFAULT_CONTACT, `back-contact-${cardType}`),
    ],
    // No seeded links: a back link exists only when the user enters it —
    // seeded `mailto:`/empty rows rendered as raw junk on the back (WD-5).
    links: [],
    detailImages: [],
  };
}

/**
 * Check if back content appears to be empty or default-only.
 * Used to decide whether to auto-populate when card type changes.
 *
 * With empty-string defaults, any field/link with content is considered custom.
 */
export function isBackContentEmptyOrDefault(backContent: BackContent): boolean {
  const hasCustomFields = backContent.fields.some(
    (f) => f.label.trim() !== '' || f.value.trim() !== ''
  );
  const hasCustomLinks = backContent.links.some(
    (l) => l.url.trim() !== '' || l.label.trim() !== ''
  );
  return !hasCustomFields && !hasCustomLinks;
}
