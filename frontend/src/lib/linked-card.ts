/**
 * Linked-card contract (CPN-03/04).
 *
 * A coupon can declare the loyalty card it converts into when the customer
 * redeems it ("After using a coupon, the card transforms into a different
 * loyalty card"). The merchant picks one of their existing cards; the UI
 * snapshots its name and type so every review surface can render the
 * "Type — Name" convention (see card-display-name.ts) without a join.
 *
 * Mirrors `Card.validate_linked_card_config` in backend/apps/cards/models.py:
 * the three keys are written together or not at all, the id is a card UUID of
 * the same business, and the name is 1-100 characters.
 */
import { formatCardDisplayName } from '@/lib/card-display-name';

/** One selectable existing card (a `ProgramLiteOut` row from the API). */
export interface LinkedCard {
  /** Card (program) UUID — `linked_card_id`. */
  id: string;
  /** The card's name as typed — `linked_card_name`. */
  name: string;
  /** The card's type key, e.g. `vip_membership` — `linked_card_type`. */
  cardType: string;
}

/** Metadata keys owned by this feature, removed together on clear. */
export const LINKED_CARD_META_KEYS: readonly ['linked_card_id', 'linked_card_name', 'linked_card_type'] = [
  'linked_card_id',
  'linked_card_name',
  'linked_card_type',
];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Read the linked-card block from stored card metadata.
 *
 * Strict: the backend contract only stores complete triples, so a partial or
 * malformed block reads as "no linked card" rather than rendering half a
 * promise to the customer.
 */
export function parseLinkedCard(meta: Record<string, unknown> | null | undefined): LinkedCard | null {
  if (!meta || typeof meta !== 'object') return null;
  const id = meta.linked_card_id;
  const name = meta.linked_card_name;
  const cardType = meta.linked_card_type;
  if (!isNonEmptyString(id) || !isNonEmptyString(name) || !isNonEmptyString(cardType)) return null;
  return { id, name: name.trim(), cardType };
}

/**
 * Merge the linked-card block into card metadata.
 *
 * Passing `null` removes the whole block outright, so the persisted metadata
 * never carries orphan display keys the backend contract rejects.
 */
export function applyLinkedCardMeta(
  meta: Record<string, unknown>,
  linked: LinkedCard | null
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...meta };
  for (const key of LINKED_CARD_META_KEYS) delete next[key];
  if (linked) {
    next.linked_card_id = linked.id;
    next.linked_card_name = linked.name;
    next.linked_card_type = linked.cardType;
  }
  return next;
}

/**
 * Display name for a linked card under the CPN-05 convention
 * "Card Type — Custom Name". The caller resolves the translated type label
 * (CARD_TYPE_LABEL_KEYS + t()) and passes it in, keeping this module free of
 * i18n lookups like card-display-name.ts.
 */
export function linkedCardDisplayName(linked: LinkedCard, typeLabel: string): string {
  return formatCardDisplayName(linked.cardType, linked.name, typeLabel);
}

const LINKED_CARD_KEY_SET: ReadonlySet<string> = new Set<string>(LINKED_CARD_META_KEYS);

/** Whether a metadata key belongs to this feature's block. */
export function isLinkedCardMetaKey(key: string): boolean {
  return LINKED_CARD_KEY_SET.has(key);
}
