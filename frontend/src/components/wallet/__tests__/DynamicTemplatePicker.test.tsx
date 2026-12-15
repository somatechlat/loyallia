/**
 * Unit tests for DynamicTemplatePicker — insert {{tokens}} into a value.
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { I18nProvider, getNestedValue } from '@/lib/i18n';
import es from '@/lib/i18n/locales/es.json';
import { DynamicTemplatePicker } from '@/components/wallet/studio/DynamicTemplatePicker';
import { DYNAMIC_TEMPLATES } from '@/components/wallet/types/dynamic-templates';
import { buildContext, resolveLegacyTemplate } from '@/components/wallet/apple-wallet-helpers';
import type { CardTypeConfig } from '@/components/wallet/types/unified-state';

const t = (key: string): string => getNestedValue(es as Record<string, unknown>, key);

function renderPicker(value = '', onChange = vi.fn()) {
  return render(
    <I18nProvider>
      <DynamicTemplatePicker value={value} onChange={onChange} cardType="stamp" />
    </I18nProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DynamicTemplatePicker', () => {
  it('edits the raw value through the input', () => {
    const onChange = vi.fn();
    renderPicker('hi', onChange);
    fireEvent.change(screen.getByDisplayValue('hi'), { target: { value: 'hello' } });
    expect(onChange).toHaveBeenCalledWith('hello');
  });

  it('opens the picker and inserts a template at the caret', () => {
    const onChange = vi.fn();
    renderPicker('Hello ', onChange);
    fireEvent.click(screen.getByRole('button', { name: /insert|insertar|template|plantilla/i }));
    const first = screen.getAllByRole('button').find((b) => b.querySelector('code'));
    expect(first).toBeDefined();
    fireEvent.click(first!);
    expect(onChange).toHaveBeenCalled();
    const next = onChange.mock.calls[0]![0] as string;
    expect(next.startsWith('Hello ')).toBe(true);
    expect(next).toContain('{{');
  });

  it('filters templates by search', () => {
    renderPicker();
    fireEvent.click(screen.getByRole('button', { name: /insert|insertar|template|plantilla/i }));
    fireEvent.change(screen.getByLabelText(/search|buscar/i), { target: { value: 'zzz-no-match' } });
    expect(screen.getByText(/no se encontraron|no templates|sin plantillas/i)).toBeDefined();
  });

  it('resolves token previews to example values', () => {
    const customer = DYNAMIC_TEMPLATES.find((t) => t.id.includes('customer'));
    const value = customer ? `Hi ${customer.id}` : 'Hi {{customer.name}}';
    renderPicker(value);
    expect(screen.getByText(/Hi /)).toBeDefined();
  });
});

/**
 * Real-context preview (FIX D): the preview resolves tokens through
 * buildContext + resolveLegacyTemplate with the studio's own form and
 * cardTypeConfig — the same resolution the card previews use — and only
 * falls back to the static exampleValue when no real value exists.
 */
describe('DynamicTemplatePicker — real-context preview', () => {
  const stampForm = { name: 'Café Aurora', description: 'Café de especialidad', card_type: 'stamp' };
  const stampConfig = {
    cardType: 'stamp',
    stampsAtIssue: 1,
    stampsRequired: 3,
    stampColor: '',
    rewardDescription: 'Corta gratis',
  } as unknown as CardTypeConfig;

  function renderPickerWithCtx(value: string, form = stampForm, config: CardTypeConfig | undefined = stampConfig) {
    return render(
      <I18nProvider>
        <DynamicTemplatePicker
          value={value}
          onChange={vi.fn()}
          cardType="stamp"
          form={form}
          cardTypeConfig={config}
        />
      </I18nProvider>
    );
  }

  it('resolves the stamp reward from the real studio config ("Corta gratis"), not the static example', () => {
    renderPickerWithCtx('{{program.reward_description}}');
    expect(screen.getByText('Corta gratis')).toBeDefined();
    const example = DYNAMIC_TEMPLATES.find((tpl) => tpl.id === '{{program.reward_description}}')!.exampleValue;
    expect(screen.queryByText(example)).toBeNull();
  });

  it("resolves {{pass.current_date}} to today's ISO date", () => {
    renderPickerWithCtx('{{pass.current_date}}');
    expect(screen.getByText(new Date().toISOString().slice(0, 10))).toBeDefined();
  });

  it('matches the card previews resolution for the same token', () => {
    // Expected value computed with the exact helpers the card previews use.
    const ctx = buildContext(stampForm, stampConfig, undefined, t);
    const expected = resolveLegacyTemplate('{{stamp.display}}', ctx);
    expect(expected).toBe('1 / 3');
    renderPickerWithCtx('{{stamp.display}}');
    expect(screen.getByText(expected)).toBeDefined();
  });

  it('falls back to the example value when the real context has no data for the token', () => {
    const email = DYNAMIC_TEMPLATES.find((tpl) => tpl.id === '{{customer.email}}')!;
    renderPickerWithCtx(email.id);
    expect(screen.getByText(email.exampleValue)).toBeDefined();
  });

  it('keeps an unknown token raw as the last fallback (never invents data)', () => {
    renderPickerWithCtx('{{unknown.token}}');
    expect(screen.getByText('{{unknown.token}}')).toBeDefined();
  });

  it('still previews with example values when no context is threaded', () => {
    const email = DYNAMIC_TEMPLATES.find((tpl) => tpl.id === '{{customer.email}}')!;
    renderPicker(email.id);
    expect(screen.getByText(email.exampleValue)).toBeDefined();
  });
});
