/**
 * Card naming display convention (CPN-05): "Card Type — Custom Name".
 *
 * Display-only helper: the stored name always stays exactly as the user typed
 * it. Components resolve the translated card-type label via i18n
 * (CARD_TYPE_LABEL_KEYS + t()) and pass it in.
 */

/**
 * Format a card display name as "TypeLabel — Name" (em dash with spaces).
 *
 * - Empty/whitespace name => just the type label.
 * - Empty type label => falls back to the raw card type, then to the name,
 *   so the result never renders as a bare " — Name".
 */
export function formatCardDisplayName(cardType: string, name: string, typeLabel: string): string {
  const label = typeLabel.trim() || cardType.trim();
  const custom = name.trim();
  if (!custom) return label;
  return label ? `${label} — ${custom}` : custom;
}
