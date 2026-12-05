'use client';

/**
 * LinkedCardSelector — CPN-03/04 "Plantilla tarjeta vinculada".
 *
 * Lets the merchant choose which of their existing cards a coupon converts
 * into when the customer redeems it ("After using a coupon, the card
 * transforms into a different loyalty card. User selects which existing card
 * it converts to."). Options are labelled with the CPN-05 convention
 * "Card Type — Custom Name" so cards are recognisable by their custom names.
 *
 * Writes the three-key display snapshot (`linked_card_id`, `linked_card_name`,
 * `linked_card_type`) into card metadata as one block; clearing removes the
 * block entirely (see lib/linked-card.ts).
 */
import React from 'react';
import { useI18n } from '@/lib/i18n';
import { programsApi } from '@/lib/api';
import { CARD_TYPE_LABEL_KEYS } from '@/components/programs/constants';
import {
  applyLinkedCardMeta,
  linkedCardDisplayName,
  parseLinkedCard,
  type LinkedCard,
} from '@/lib/linked-card';
import type { ConfigProps } from './configs/types';

/** Row shape of `ProgramLiteOut` — the picker input for existing cards. */
interface ProgramRow {
  id: string;
  name: string;
  card_type: string;
}

function toLinkedCard(row: ProgramRow): LinkedCard {
  return { id: row.id, name: row.name, cardType: row.card_type };
}

export function LinkedCardSelector({ meta, setMeta }: ConfigProps) {
  const { t } = useI18n();
  const [rows, setRows] = React.useState<ProgramRow[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const selected = parseLinkedCard(meta);

  React.useEffect(() => {
    let cancelled = false;
    setRows(null);
    setFailed(false);
    programsApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const body = res?.data as { programs?: ProgramRow[] } | undefined;
        setRows(Array.isArray(body?.programs) ? body.programs : []);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const select = React.useCallback(
    (linked: LinkedCard | null) => setMeta((prev) => applyLinkedCardMeta(prev, linked)),
    [setMeta]
  );

  const selectedLabel = selected
    ? linkedCardDisplayName(selected, t(CARD_TYPE_LABEL_KEYS[selected.cardType]?.labelKey ?? ''))
    : '';

  return (
    <div data-testid="linked-card-selector">
      <label className="label" htmlFor="linked-card-select">
        {t('programs.couponConfig.linkedCard.selectLabel')}
      </label>
      <select
        id="linked-card-select"
        className="input"
        value={selected?.id ?? ''}
        disabled={!rows || rows.length === 0}
        onChange={(e) => {
          const row = rows?.find((r) => r.id === e.target.value);
          select(row ? toLinkedCard(row) : null);
        }}
        data-testid="linked-card-select"
      >
        <option value="">{t('programs.couponConfig.linkedCard.none')}</option>
        {(rows ?? []).map((row) => {
          const linked = toLinkedCard(row);
          return (
            <option key={row.id} value={row.id} data-testid={`linked-card-option-${row.id}`}>
              {linkedCardDisplayName(linked, t(CARD_TYPE_LABEL_KEYS[row.card_type]?.labelKey ?? ''))}
            </option>
          );
        })}
      </select>

      {rows === null && (
        <p className="text-xs text-surface-400 mt-1" data-testid="linked-card-loading">
          {t('programs.couponConfig.linkedCard.loading')}
        </p>
      )}
      {failed && (
        <p className="text-xs text-red-500 mt-1" data-testid="linked-card-error">
          {t('programs.couponConfig.linkedCard.error')}
        </p>
      )}
      {rows !== null && !failed && rows.length === 0 && (
        <p className="text-xs text-surface-400 mt-1" data-testid="linked-card-empty">
          {t('programs.couponConfig.linkedCard.empty')}
        </p>
      )}
      {selected && (
        <p className="text-xs text-surface-500 mt-1.5" data-testid="linked-card-selected">
          {t('programs.couponConfig.linkedCard.help')} <strong>{selectedLabel}</strong>
        </p>
      )}
    </div>
  );
}

export default LinkedCardSelector;
