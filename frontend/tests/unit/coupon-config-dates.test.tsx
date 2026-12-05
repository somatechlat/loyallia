/**
 * Unit tests for the coupon config date fields (gap §12 "Date validation").
 *
 * The inline errors are the frontend half of the rule: end >= start (same-day
 * allowed) and no date in the past. Future/past fixtures are far from "today"
 * so the assertions cannot flake across midnight.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import CouponConfig from '@/components/programs/configs/CouponConfig';

vi.mock('@/components/programs/LinkedCardSelector', () => ({ default: () => null }));

function renderCoupon(meta: Record<string, unknown>) {
  render(
    <I18nProvider>
      <CouponConfig meta={{ coupon_expiry: 'dates', ...meta }} setMeta={() => {}} />
    </I18nProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CouponConfig — date validation', () => {
  it('shows no date errors for a future range', () => {
    renderCoupon({ coupon_start_date: '2999-01-01', coupon_end_date: '2999-02-01' });
    expect(screen.queryByText('La fecha de fin debe ser posterior a la fecha de inicio.')).toBeNull();
    expect(screen.queryByText('La fecha no puede estar en el pasado.')).toBeNull();
  });

  it('accepts a same-day range', () => {
    renderCoupon({ coupon_start_date: '2999-01-01', coupon_end_date: '2999-01-01' });
    expect(screen.queryByText('La fecha de fin debe ser posterior a la fecha de inicio.')).toBeNull();
    expect(screen.queryByText('La fecha no puede estar en el pasado.')).toBeNull();
  });

  it('flags end before start', () => {
    renderCoupon({ coupon_start_date: '2999-02-01', coupon_end_date: '2999-01-01' });
    expect(screen.getByText('La fecha de fin debe ser posterior a la fecha de inicio.')).toBeTruthy();
  });

  it('flags a start date in the past', () => {
    renderCoupon({ coupon_start_date: '2000-01-01' });
    expect(screen.getByText('La fecha no puede estar en el pasado.')).toBeTruthy();
  });

  it('flags both dates in the past', () => {
    renderCoupon({ coupon_start_date: '2000-01-01', coupon_end_date: '2000-02-01' });
    expect(screen.getAllByText('La fecha no puede estar en el pasado.')).toHaveLength(2);
  });

  it('does not render date fields for unlimited expiry', () => {
    render(
      <I18nProvider>
        <CouponConfig meta={{ coupon_expiry: 'unlimited', coupon_start_date: '2000-01-01' }} setMeta={() => {}} />
      </I18nProvider>
    );
    expect(screen.queryByText('La fecha no puede estar en el pasado.')).toBeNull();
  });
});
