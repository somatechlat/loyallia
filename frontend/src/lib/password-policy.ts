/**
 * Shared password policy.
 *
 * Mirrors the backend rule — Django `AUTH_PASSWORD_VALIDATORS` and the
 * authentication schemas enforce a 12-character minimum (`MinimumLengthValidator`
 * with `min_length=12`). Every password input and client-side check in the app
 * must use this constant so the UI never accepts a password the API rejects.
 */

/** Minimum password length accepted anywhere in the product. */
export const PASSWORD_MIN_LENGTH = 12;
