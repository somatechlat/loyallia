/**
 * Stamp seed fields (B.7.4 on-card vocabulary): program/customer names,
 * reward, stamps-needed and the enrollment date token.
 */
import { describe, it, expect } from 'vitest';
import { seedDefaultWalletFields } from '@/components/wallet/seed-default-fields';

describe('seedDefaultWalletFields stamp card', () => {
  it('seeds the B.7.4 on-card fields including the enrollment date', () => {
    const fields = seedDefaultWalletFields('stamp');
    const byId = Object.fromEntries(fields.map((f) => [f.id, f]));

    expect(byId.customer_name?.value).toBe('{{customer.name}}');
    expect(byId.program_name?.value).toBe('{{program.name}}');
    expect(byId.reward?.value).toBe('{{program.reward_description}}');
    expect(byId.stamps?.value).toBe('{{stamp.count}} / {{stamp.total}}');

    // "Fecha de registro de cliente" — the enrollment-date runtime token.
    expect(byId.enrollment_date?.value).toBe('{{pass.enrolled_date}}');
    expect(byId.enrollment_date?.isDynamic).toBe(true);
    expect(byId.enrollment_date?.showOnApple).toBe(true);
    expect(byId.enrollment_date?.showOnGoogle).toBe(true);
  });

  it('does not seed the enrollment date on non-stamp types', () => {
    const fields = seedDefaultWalletFields('coupon');
    expect(fields.some((f) => f.id === 'enrollment_date')).toBe(false);
  });
});
