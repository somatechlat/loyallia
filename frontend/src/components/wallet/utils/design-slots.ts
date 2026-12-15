/**
 * Field-slot resolution shared by every wallet preview surface — the Apple
 * face, the Google face, the wizard mini preview and the back surfaces — and
 * mirrored byte-for-byte by the export builders
 * (`backend/apps/customers/pass_engine/preview_slots.py`; the parity tests pin
 * both sides).
 *
 * WD-5 blank rule (the export parity target): a field renders only when its
 * **resolved** value is non-blank. An empty slot is omitted entirely — label
 * and all — never rendered as a label over an empty body and never filled with
 * invented copy. The same rule governs what lands in the exported `.pkpass` /
 * Google bytes: what the preview omits, the pass omits.
 */

import type { FieldDataType } from '@/components/wallet/types/unified-field';
import type { CardTypeConfig } from '@/components/wallet/types/card-type-config';
import { resolveLegacyTemplate } from '@/components/wallet/apple-wallet-helpers';
import { formatFieldValue } from '@/components/wallet/utils/field-formatting';
import {
  resolveHeaderBadgeValue,
  resolveHeaderBadgeLabel,
} from '@/components/wallet/utils/header-badge';

type Translate = (key: string) => string;

/** Minimal field shape the slot resolvers need (any surface's field model). */
export interface SlotField {
  label: string;
  value: string;
  dataType?: FieldDataType;
}

/**
 * Resolve a design field's display value: template tokens resolve against the
 * shared context first (`resolveLegacyTemplate`), then the value formats by
 * its data type. Identical on every surface so a token never renders raw on
 * one surface and as data on another.
 */
export function resolveFieldDisplay(
  value: string | undefined,
  dataType: FieldDataType | undefined,
  ctx: Record<string, string | undefined>
): string {
  return formatFieldValue(resolveLegacyTemplate(value ?? '', ctx), dataType ?? 'text');
}

/**
 * WD-5 blank rule: the slot is empty when the **resolved** value is blank.
 * The test runs on the resolved value (not the raw template), so a token that
 * resolves to no data (`{{pass.last_message}}` with no message) counts as
 * empty and the slot is omitted — exactly what the export does.
 */
export function isBlankField(
  value: string | undefined,
  ctx: Record<string, string | undefined>
): boolean {
  return resolveLegacyTemplate(value ?? '', ctx).trim() === '';
}

/**
 * The first field that would actually render (WD-5): blank fields are omitted
 * before the slot assigns — exactly as the export omits them — so "first"
 * always means the first non-blank field. Used by every hero caller
 * (`AppleWalletPreview.tsx`, `GoogleWalletPreview.tsx`,
 * `programs/WalletPreviewContent.tsx`) and mirrored by the export builders
 * (`backend/apps/customers/pass_engine/preview_slots.py`).
 */
export function firstNonBlankField<T extends SlotField>(
  fields: T[] | undefined,
  ctx: Record<string, string | undefined>
): T | undefined {
  return (fields ?? []).find((f) => !isBlankField(f.value, ctx));
}

/**
 * The header status badge (WD §7.1) — the accent pill on the card face.
 *
 * Resolution order, identical on Apple and Google:
 *  1. the design's own first non-blank header-group field (user input) — blank
 *     fields are omitted entirely (WD-5) before the slot assigns, exactly as
 *     the export omits them, so "first" always means the first field that
 *     would actually render;
 *  2. otherwise the `cardTypeConfig` status (`utils/header-badge.ts`),
 *     labelled so the label means exactly the value shown;
 *  3. otherwise no pill at all — the slot is omitted.
 */
export function resolvePillSlot(
  fields: SlotField[] | undefined,
  cardType: string,
  cardTypeConfig: CardTypeConfig | undefined,
  ctx: Record<string, string | undefined>,
  t: Translate
): { label: string; value: string } | undefined {
  for (const field of fields ?? []) {
    const value = resolveFieldDisplay(field.value, field.dataType, ctx);
    if (value.trim() !== '') return { label: field.label, value };
  }
  const derived = resolveHeaderBadgeValue(cardType, cardTypeConfig, t);
  if (derived.trim() !== '') {
    return { label: resolveHeaderBadgeLabel(cardType, t), value: derived };
  }
  return undefined;
}
