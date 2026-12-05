/**
 * Unit tests for coupon date-range validation (gap §12 "Date validation").
 */
import { describe, it, expect } from 'vitest';
import { couponDateIssues } from '@/lib/coupon-dates';

const TODAY = '2026-12-05';

describe('couponDateIssues', () => {
  it('returns no issues when no dates are set', () => {
    expect(couponDateIssues({}, TODAY)).toEqual([]);
    expect(couponDateIssues({ coupon_start_date: '', coupon_end_date: '' }, TODAY)).toEqual([]);
  });

  it('accepts a future range', () => {
    expect(couponDateIssues({
      coupon_start_date: '2026-12-10',
      coupon_end_date: '2026-12-20',
    }, TODAY)).toEqual([]);
  });

  it('accepts a same-day range (end >= start)', () => {
    expect(couponDateIssues({
      coupon_start_date: '2026-12-10',
      coupon_end_date: '2026-12-10',
    }, TODAY)).toEqual([]);
  });

  it('accepts a start date of today', () => {
    expect(couponDateIssues({ coupon_start_date: TODAY }, TODAY)).toEqual([]);
  });

  it('flags end before start', () => {
    expect(couponDateIssues({
      coupon_start_date: '2026-12-20',
      coupon_end_date: '2026-12-10',
    }, TODAY)).toEqual([
      { field: 'coupon_end_date', code: 'end_before_start' },
    ]);
  });

  it('flags a start date in the past', () => {
    expect(couponDateIssues({ coupon_start_date: '2026-12-04' }, TODAY)).toEqual([
      { field: 'coupon_start_date', code: 'in_past' },
    ]);
  });

  it('flags an end date in the past', () => {
    expect(couponDateIssues({ coupon_end_date: '2020-01-01' }, TODAY)).toEqual([
      { field: 'coupon_end_date', code: 'in_past' },
    ]);
  });

  it('reports past dates and inverted range together, in field order', () => {
    expect(couponDateIssues({
      coupon_start_date: '2026-12-04',
      coupon_end_date: '2026-12-01',
    }, TODAY)).toEqual([
      { field: 'coupon_start_date', code: 'in_past' },
      { field: 'coupon_end_date', code: 'in_past' },
      { field: 'coupon_end_date', code: 'end_before_start' },
    ]);
  });

  it('ignores blank and non-string values', () => {
    expect(couponDateIssues({
      coupon_start_date: '   ',
      coupon_end_date: 12345,
    }, TODAY)).toEqual([]);
  });

  it('trims whitespace around date values', () => {
    expect(couponDateIssues({
      coupon_start_date: '  2026-12-10  ',
      coupon_end_date: ' 2026-12-20 ',
    }, TODAY)).toEqual([]);
    expect(couponDateIssues({ coupon_start_date: ' 2020-01-01 ' }, TODAY)).toEqual([
      { field: 'coupon_start_date', code: 'in_past' },
    ]);
  });
});
