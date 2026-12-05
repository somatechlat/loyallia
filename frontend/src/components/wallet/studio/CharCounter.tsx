/**
 * Live character counter for push notification text inputs.
 *
 * Shows "Caracteres: N/M" under the field and turns amber past the limit so
 * the merchant always knows how much of the push budget is left.
 */

'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';

export interface CharCounterProps {
  /** Current text length. */
  count: number;
  /** Maximum allowed length. */
  max: number;
  /** Optional test id for E2E assertions. */
  testId?: string;
}

export function CharCounter({ count, max, testId }: CharCounterProps) {
  const { t } = useI18n();
  const over = count > max;
  return (
    <span
      className={`text-[10px] font-medium ${over ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-400 dark:text-neutral-500'}`}
      data-testid={testId}
    >
      {t('wallet.studio.notifications.charCount', { count, max })}
    </span>
  );
}
