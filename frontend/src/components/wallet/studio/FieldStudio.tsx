/**
 * Main field editor container — SRS-003 Section 8.3.
 *
 * Panel-based groups with inline expanded editing.
 * No modal — all editing happens inline.
 */

'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { useI18n } from '@/lib/i18n';
import { usePlanFeatures } from '@/hooks/usePlanFeatures';
import { LockedFeature } from './LockedFeature';
import { FieldLimitIndicator } from './FieldLimitIndicator';
import type { UnifiedField, FieldGroup, CardType, PlatformView, CardTypeConfig } from '@/components/wallet/types/unified-state';
import { validateFieldGroupLimits, canAddFieldToGroup, getCombinedLimitWarning } from '@/components/wallet/utils/field-validation';
import { FieldCard } from './FieldCard';

export interface FieldStudioProps {
  fields: UnifiedField[];
  cardType: CardType;
  barcodeFormat?: string;
  /**
   * Active platform surface. The editor shows exactly the fields that appear
   * on the selected platform(s): 'apple' → Apple-visible fields only,
   * 'google' → Google-visible only, 'both' → everything with platform chips.
   */
  platformView?: PlatformView;
  /** Studio form + config so token previews resolve with real data (FIX D). */
  form?: { name: string; description: string; card_type: string };
  cardTypeConfig?: CardTypeConfig;
  onUpdateFields: (fields: UnifiedField[] | ((prev: UnifiedField[]) => UnifiedField[])) => void;
}

/** True when the field renders on the given platform surface. */
function isVisibleOn(field: UnifiedField, view: PlatformView): boolean {
  if (view === 'apple') return field.showOnApple;
  if (view === 'google') return field.showOnGoogle;
  return field.showOnApple || field.showOnGoogle;
}

const FIELD_GROUPS: FieldGroup[] = ['header', 'primary', 'secondary', 'auxiliary', 'back'];

function createEmptyField(group: FieldGroup, order: number, view: PlatformView = 'both'): UnifiedField {
  return {
    id: `field-${crypto.randomUUID()}`,
    label: '',
    value: '',
    fieldGroup: group,
    order,
    // A field created while designing one surface belongs to that surface —
    // editing "Apple" must not silently publish the field to Google too.
    showOnApple: view !== 'google',
    showOnGoogle: view !== 'apple',
    isDynamic: false,
    dataType: 'text',
    appleOptions: {},
    googleOptions: { isPredefined: false },
    notifications: {},
    formatting: { isLink: false },
  };
}

/* ── Icons ────────────────────────────────────────────────────────── */

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

function ArrowUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
}

function ArrowDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/* ── Component ────────────────────────────────────────────────────── */

export function FieldStudio({ fields, cardType, barcodeFormat, platformView = 'both', form, cardTypeConfig, onUpdateFields }: FieldStudioProps) {
  const { t } = useI18n();
  const planFeatures = usePlanFeatures();
  const [dragOverGroup, setDragOverGroup] = useState<FieldGroup | null>(null);

  const groupValidations = useMemo(
    () => validateFieldGroupLimits(fields, cardType, barcodeFormat),
    [fields, cardType, barcodeFormat]
  );

  const combinedWarning = useMemo(
    () => getCombinedLimitWarning(fields, cardType, barcodeFormat),
    [fields, cardType, barcodeFormat]
  );

  const fieldsByGroup = useMemo(() => {
    const map = new Map<FieldGroup, UnifiedField[]>();
    for (const group of FIELD_GROUPS) {
      const groupFields = fields
        // Platform-scoped editing: only fields that render on the selected
        // surface are editable here. A field hidden on the active platform is
        // invisible on the issued pass too, so it must not occupy the editor.
        .filter((f) => f.fieldGroup === group && isVisibleOn(f, platformView))
        .sort((a, b) => a.order - b.order);
      map.set(group, groupFields);
    }
    return map;
  }, [fields, platformView]);

  const handleUpdateField = useCallback(
    (fieldId: string, partial: Partial<UnifiedField>) => {
      onUpdateFields((prev) =>
        prev.map((f) => (f.id === fieldId ? { ...f, ...partial } : f))
      );
    },
    [onUpdateFields]
  );

  const handleDeleteField = useCallback(
    (fieldId: string) => {
      onUpdateFields((prev) => prev.filter((f) => f.id !== fieldId));
    },
    [onUpdateFields]
  );

  const handleToggleVisibility = useCallback(
    (fieldId: string, visible: boolean) => {
      onUpdateFields((prev) =>
        prev.map((f) => {
          if (f.id !== fieldId) return f;
          // Visibility toggles only the active platform surface(s) —
          // never both at once. 'both' intentionally affects both.
          if (platformView === 'apple') return { ...f, showOnApple: visible };
          if (platformView === 'google') return { ...f, showOnGoogle: visible };
          return { ...f, showOnApple: visible, showOnGoogle: visible };
        })
      );
    },
    [onUpdateFields, platformView]
  );

  const handleAddField = useCallback(
    (group: FieldGroup) => {
      const groupFields = fields.filter((f) => f.fieldGroup === group);
      if (!canAddFieldToGroup(fields, group, cardType, barcodeFormat)) return;

      const newField = createEmptyField(group, groupFields.length, platformView);
      onUpdateFields((prev) => [...prev, newField]);
    },
    [fields, cardType, barcodeFormat, platformView, onUpdateFields]
  );

  /* ── Drag & drop ────────────────────────────────────────────────── */

  const handleDragOver = useCallback(
    (e: React.DragEvent, group: FieldGroup) => {
      e.preventDefault();
      setDragOverGroup(group);
    },
    []
  );

  const handleDragLeave = useCallback(() => {
    setDragOverGroup(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetGroup: FieldGroup) => {
      e.preventDefault();
      const sourceId = e.dataTransfer.getData('text/plain');
      setDragOverGroup(null);

      if (!sourceId) return;

      onUpdateFields((prev) => {
        const sourceField = prev.find((f) => f.id === sourceId);
        if (!sourceField) return prev;

        // If moving to a different group, check limits
        if (sourceField.fieldGroup !== targetGroup) {
          const otherFields = prev.filter((f) => f.id !== sourceId);
          if (!canAddFieldToGroup(otherFields, targetGroup, cardType)) {
            return prev;
          }
        }

        const targetGroupFields = prev
          .filter((f) => f.fieldGroup === targetGroup && f.id !== sourceId)
          .sort((a, b) => a.order - b.order);

        // Determine drop position based on mouse Y relative to items
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const relativeY = e.clientY - rect.top;
        const itemHeight = 56; // Approximate height of each card / compact row
        const dropIndex = Math.min(
          Math.max(0, Math.floor(relativeY / itemHeight)),
          targetGroupFields.length
        );

        const updated = prev.map((f) => {
          if (f.id === sourceId) {
            return { ...f, fieldGroup: targetGroup, order: dropIndex };
          }
          return f;
        });

        // Reorder target group
        const groupFields = updated
          .filter((f) => f.fieldGroup === targetGroup)
          .sort((a, b) => a.order - b.order);

        const reordered = groupFields.map((f, idx) => ({ ...f, order: idx }));

        return updated.map((f) => {
          const reorderedField = reordered.find((r) => r.id === f.id);
          return reorderedField ?? f;
        });
      });
    },
    [onUpdateFields, cardType]
  );

  /* ── Reorder buttons ────────────────────────────────────────────── */

  const handleReorder = useCallback(
    (fieldId: string, direction: 'up' | 'down') => {
      onUpdateFields((prev) => {
        const field = prev.find((f) => f.id === fieldId);
        if (!field) return prev;

        const groupFields = prev
          .filter((f) => f.fieldGroup === field.fieldGroup)
          .sort((a, b) => a.order - b.order);

        const index = groupFields.findIndex((f) => f.id === fieldId);
        if (index === -1) return prev;

        const newIndex = direction === 'up' ? index - 1 : index + 1;
        if (newIndex < 0 || newIndex >= groupFields.length) return prev;

        const newGroupFields = [...groupFields];
        [newGroupFields[index], newGroupFields[newIndex]] = [
          newGroupFields[newIndex]!,
          newGroupFields[index]!,
        ];

        const reordered = newGroupFields.map((f, idx) => ({ ...f, order: idx }));

        return prev.map((f) => {
          const updated = reordered.find((r) => r.id === f.id);
          return updated ?? f;
        });
      });
    },
    [onUpdateFields]
  );

  return (
    <div className="space-y-2">
      {!planFeatures.hasAdvancedFields && (
        <LockedFeature
          featureName={t('wallet.studio.locked.advancedFields')}
          requiredPlan="Profesional"
          isLocked={!planFeatures.hasAdvancedFields}
        >
          <div className="h-8" />
        </LockedFeature>
      )}
      {combinedWarning && (
        <div className="p-2 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
          <svg className="w-3.5 h-3.5 mt-0.5 text-amber-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
          {t(`wallet.studio.fieldValidation.${combinedWarning.message}`, {
            max: combinedWarning.max,
            current: combinedWarning.current,
          })}
        </div>
      )}
      {FIELD_GROUPS.map((group) => {
        const groupFields = fieldsByGroup.get(group) ?? [];
        const validation = groupValidations.find((v) => v.group === group);
        const canAdd = validation ? validation.current < validation.max : false;
        const isDragOver = dragOverGroup === group;

        return (
          <div
            key={group}
            data-testid={`field-group-${group}`}
            className={`rounded-lg border transition-colors ${
              isDragOver
                ? 'border-blue-400 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-900/20'
                : 'border-neutral-200 dark:border-neutral-700'
            }`}
            onDragOver={(e) => handleDragOver(e, group)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, group)}
          >
            {/* Group header */}
            <div className="px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 rounded-t-lg border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {t(`wallet.studio.group.${group}.title`)}
                </h4>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0">
                  {t(`wallet.studio.group.${group}.subtitle`, { max: validation?.max ?? 0 })}
                </p>
              </div>
              {validation && (
                <FieldLimitIndicator
                  group={group}
                  current={validation.current}
                  max={validation.max}
                />
              )}
            </div>

            {/* Fields */}
            <div className="p-2 space-y-1.5 min-h-[36px]">
              {groupFields.length === 0 ? (
                <div className="text-center py-3 text-xs text-neutral-400 dark:text-neutral-500">
                  {t('wallet.studio.group.empty')}
                </div>
              ) : (
                groupFields.map((field, index) => (
                  <div key={field.id} className="relative group/field">
                    <FieldCard
                      field={field}
                      cardType={cardType}
                      platformView={platformView}
                      form={form}
                      cardTypeConfig={cardTypeConfig}
                      onUpdateField={handleUpdateField}
                      onDeleteField={handleDeleteField}
                      onToggleVisibility={handleToggleVisibility}
                    />

                    {/* Reorder buttons */}
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 flex flex-col opacity-0 group-hover/field:opacity-100 focus-within:opacity-100 transition-opacity z-10 bg-white/90 dark:bg-neutral-800/90 rounded shadow-sm">
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReorder(field.id, 'up');
                          }}
                          className="p-0.5 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          aria-label={t('wallet.studio.field.moveUp')}
                          title={t('wallet.studio.field.moveUp')}
                        >
                          <ArrowUpIcon className="w-3 h-3" />
                        </button>
                      )}
                      {index < groupFields.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReorder(field.id, 'down');
                          }}
                          className="p-0.5 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          aria-label={t('wallet.studio.field.moveDown')}
                          title={t('wallet.studio.field.moveDown')}
                        >
                          <ArrowDownIcon className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add button */}
            {canAdd && (
              <div className="px-2 pb-2">
                <button
                  type="button"
                  onClick={() => handleAddField(group)}
                  data-testid={`add-field-${group}`}
                  className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-dashed border-neutral-300 dark:border-neutral-600 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label={t('wallet.studio.group.add', { group: t(`wallet.studio.group.${group}.title`) })}
                >
                  <PlusIcon className="w-3 h-3" />
                  {t(`wallet.studio.group.add.${group}`)}
                  {validation && validation.max < Infinity && (
                    <span className="text-neutral-400 dark:text-neutral-500">
                      ({validation.max - validation.current})
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
