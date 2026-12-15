/**
 * Design score panel (FIX F2).
 *
 * The "checks passed" counter must count only the weighted checks — the two
 * 0-weight informational checks (colour harmony, notifications) are shown in
 * the grid but never counted ("X/14 checks", not "X/16").
 */
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { DesignScore } from '@/components/wallet/studio/DesignScore';
import type { DesignScoreResult } from '@/hooks/useDesignScore';

const CHECK_IDS = [
  'contrast_text',
  'contrast_label',
  'logo_present',
  'logo_dimensions',
  'primary_field',
  'hero_present',
  'image_aspect_ratios',
  'barcode_configured',
  'has_back_fields',
  'has_terms',
  'has_contact_info',
  'has_program_rules',
  'back_content_length',
  'platform_compat',
];

function buildResult(): DesignScoreResult {
  // 12 of 14 weighted checks pass; both informational checks "pass" too —
  // they must not inflate the counter to 14/16.
  const weighted = CHECK_IDS.map((id, index) => ({
    id,
    label: `wallet.designScore.checks.${id}`,
    passed: index < 12,
  }));
  return {
    score: 8.4,
    level: 'bueno',
    checks: [
      ...weighted,
      { id: 'color_harmony', label: 'wallet.designScore.checks.color_harmony', passed: true, informational: true },
      { id: 'notifications_ok', label: 'wallet.designScore.checks.notifications_ok', passed: true, informational: true },
    ],
  };
}

afterEach(() => {
  cleanup();
});

describe('DesignScore counter', () => {
  it('counts only the 14 weighted checks', () => {
    render(
      <I18nProvider>
        <DesignScore result={buildResult()} />
      </I18nProvider>,
    );

    expect(screen.getByText((content) => content.includes('12/14'))).toBeTruthy();
  });

  it('never renders the 16-check total', () => {
    render(
      <I18nProvider>
        <DesignScore result={buildResult()} />
      </I18nProvider>,
    );

    expect(screen.queryByText((content) => /\/16/.test(content))).toBeNull();
  });

  it('still shows every check in the grid, informational included', () => {
    render(
      <I18nProvider>
        <DesignScore result={buildResult()} />
      </I18nProvider>,
    );

    expect(screen.getByText((content) => content.includes('12/14'))).toBeTruthy();
    // The grid keeps all 16 rows visible.
    const rows = document.querySelectorAll('.grid > div');
    expect(rows.length).toBe(16);
  });
});
