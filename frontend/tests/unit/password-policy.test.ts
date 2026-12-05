/**
 * Locks the shared password policy to the backend rule
 * (Django AUTH_PASSWORD_VALIDATORS MinimumLengthValidator min_length=12).
 */
import { describe, it, expect } from 'vitest';
import { PASSWORD_MIN_LENGTH } from '@/lib/password-policy';

describe('password policy', () => {
  it('matches the backend minimum of 12 characters', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(12);
  });
});
