/**
 * Picker for dynamic value templates like {{customer.name}}.
 */

'use client';

import React, { useState, useRef, useCallback, useMemo } from 'react';
import { useI18n } from '@/lib/i18n';
import { useOptionalAuth } from '@/lib/auth';
import type { CardType, CardTypeConfig } from '@/components/wallet/types/unified-state';
import { DYNAMIC_TEMPLATES } from '@/components/wallet/types/dynamic-templates';
import {
  buildContext,
  resolveLegacyTemplate,
} from '@/components/wallet/apple-wallet-helpers';
import {
  hasDynamicTemplates,
  extractDynamicTemplates,
} from '@/components/wallet/utils/field-validation';

export interface DynamicTemplatePickerProps {
  value: string;
  onChange: (value: string) => void;
  cardType: CardType;
  buttonLabel?: React.ReactNode;
  hideInput?: boolean;
  /**
   * Studio form data (name/description/card_type) for REAL preview resolution.
   * With `cardTypeConfig`, tokens resolve through the same context the card
   * previews use; the static exampleValue is only a fallback for tokens with
   * no real data.
   */
  form?: { name: string; description: string; card_type: string };
  cardTypeConfig?: CardTypeConfig;
}

const CATEGORY_ORDER = ['Customer', 'Program', 'Card-specific'] as const;

type Category = (typeof CATEGORY_ORDER)[number];

function categorizeTemplate(templateId: string): Category {
  const body = templateId.startsWith('{{') && templateId.endsWith('}}')
    ? templateId.slice(2, -2)
    : templateId;
  const namespace = body.split('.')[0] ?? '';
  if (namespace === 'customer') return 'Customer';
  if (namespace === 'program' || namespace === 'merchant' || body === 'pass.current_date') {
    return 'Program';
  }
  return 'Card-specific';
}

export function DynamicTemplatePicker({ value, onChange, cardType, buttonLabel, hideInput, form, cardTypeConfig }: DynamicTemplatePickerProps) {
  const { t } = useI18n();
  const auth = useOptionalAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const filteredTemplates = useMemo(() => {
    const applicable = DYNAMIC_TEMPLATES.filter((t) =>
      t.applicableCardTypes.includes(cardType)
    );
    if (!search.trim()) return applicable;
    const q = search.toLowerCase();
    return applicable.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
    );
  }, [cardType, search]);

  const grouped = useMemo(() => {
    const map = new Map<Category, typeof filteredTemplates>();
    for (const cat of CATEGORY_ORDER) {
      map.set(cat, []);
    }
    for (const template of filteredTemplates) {
      const cat = categorizeTemplate(template.id);
      const arr = map.get(cat) ?? [];
      arr.push(template);
      map.set(cat, arr);
    }
    return map;
  }, [filteredTemplates]);

  const handleInsert = useCallback(
    (templateId: string) => {
      const input = inputRef.current;
      let newValue: string;
      if (input) {
        const start = input.selectionStart ?? value.length;
        const end = input.selectionEnd ?? value.length;
        const before = value.slice(0, start);
        const after = value.slice(end);
        newValue = `${before}${templateId}${after}`;
      } else {
        newValue = value + templateId;
      }
      onChange(newValue);
      setIsOpen(false);
      setSearch('');
    },
    [value, onChange]
  );

  const resolvedPreview = useMemo(() => {
    // Real preview resolution (FIX D): the same buildContext +
    // resolveLegacyTemplate pipeline the card previews use, so the preview
    // here matches what the card shows for the same token. The static
    // exampleValue applies only when no real value exists (or no studio form
    // is threaded); an unknown token stays raw as the last resort.
    const ctx = form ? buildContext(form, cardTypeConfig, undefined, t, auth?.user?.tenant_name) : undefined;
    let out = value;
    for (const token of extractDynamicTemplates(value)) {
      const template = DYNAMIC_TEMPLATES.find((t) => t.id === token);
      let resolved = ctx ? resolveLegacyTemplate(token, ctx).trim() : '';
      if (!resolved) resolved = template ? template.exampleValue : token;
      out = out.split(token).join(resolved);
    }
    return out;
  }, [value, form, cardTypeConfig, t, auth?.user?.tenant_name]);

  const hasTemplates = useMemo(() => hasDynamicTemplates(value), [value]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        {!hideInput && (
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder={t('wallet.studio.dynamicTemplates.placeholder')}
            aria-label={t('wallet.studio.fields.value')}
          />
        )}
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="flex-shrink-0 px-3 py-2 text-sm font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-expanded={isOpen}
          aria-haspopup="true"
          aria-label={t('wallet.studio.dynamicTemplates.insertTemplate')}
        >
          {buttonLabel ?? '{ }'}
        </button>
      </div>

      {hasTemplates && (
        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
          {t('wallet.studio.dynamicTemplates.preview')} <span className="font-medium text-neutral-700 dark:text-neutral-300">{resolvedPreview}</span>
        </p>
      )}

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => {
              setIsOpen(false);
              setSearch('');
            }}
            aria-hidden="true"
          />
          <div
            ref={panelRef}
            className="absolute z-20 mt-2 w-80 right-0 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-lg"
            role="dialog"
            aria-label={t('wallet.studio.dynamicTemplates.insertTemplate')}
          >
            <div className="p-3 border-b border-neutral-200 dark:border-neutral-700">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                className="w-full px-3 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('wallet.studio.dynamicTemplates.search')}
                aria-label={t('wallet.studio.dynamicTemplates.search')}
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filteredTemplates.length === 0 ? (
                <p className="text-sm text-neutral-500 dark:text-neutral-400 px-2 py-3 text-center">
                  {t('wallet.studio.dynamicTemplates.noTemplates')}
                </p>
              ) : (
                Array.from(grouped.entries()).map(([category, templates]) =>
                  templates.length > 0 ? (
                    <div key={category} className="mb-3">
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 px-2 mb-1">
                        {category}
                      </h4>
                      <div className="space-y-1">
                        {templates.map((template) => (
                          <button
                            key={template.id}
                            type="button"
                            onClick={() => handleInsert(template.id)}
                            className="w-full text-left px-2 py-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-inset"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                                {template.label}
                              </span>
                              <code className="text-[10px] text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1 rounded">
                                {template.id}
                              </code>
                            </div>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                              {template.description}
                            </p>
                            <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                              {t('wallet.studio.dynamicTemplates.example', { value: template.exampleValue })}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null
                )
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
