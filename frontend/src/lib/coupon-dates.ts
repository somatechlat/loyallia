/**
 * @description Coupon date-range validation shared by the coupon config UI
 * and the program wizard step gate (gap §12 "Date validation (end >= start)").
 * Mirrors the backend `Card.validate_coupon_config` date rules.
 */

/** A single problem found in the coupon date range. */
export type CouponDateIssue = {
  field: 'coupon_start_date' | 'coupon_end_date';
  code: 'end_before_start' | 'in_past';
};

/** Today's date as YYYY-MM-DD in the viewer's local timezone. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * @description Validate the coupon date range: end >= start (same-day ranges
 * are valid) and no date in the past. The wizard only creates new programs, so
 * every entered date counts as new — the backend keeps the same past-date rule
 * for changed values while letting unchanged stored dates pass.
 * @param {Record<string, unknown>} meta - Program metadata being edited.
 * @param {string} [today] - Override for "today" (YYYY-MM-DD), mainly for tests.
 * @returns {CouponDateIssue[]} Issues in field order; empty when valid.
 */
export function couponDateIssues(
  meta: Record<string, unknown>,
  today: string = localToday(),
): CouponDateIssue[] {
  const start = typeof meta.coupon_start_date === 'string' ? meta.coupon_start_date.trim() : '';
  const end = typeof meta.coupon_end_date === 'string' ? meta.coupon_end_date.trim() : '';
  const issues: CouponDateIssue[] = [];
  if (start && start < today) issues.push({ field: 'coupon_start_date', code: 'in_past' });
  if (end && end < today) issues.push({ field: 'coupon_end_date', code: 'in_past' });
  if (start && end && end < start) issues.push({ field: 'coupon_end_date', code: 'end_before_start' });
  return issues;
}
