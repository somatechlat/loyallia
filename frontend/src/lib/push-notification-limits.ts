/**
 * Push notification text limits (client requirements — push on card save).
 *
 * The client asked the platform to define and enforce a maximum length for
 * push title and body text, showing the limit and a live character count.
 * These constants are the single source of truth for every push text input
 * in the wallet studio.
 */

/** Maximum characters for a push notification title/header. */
export const PUSH_TITLE_MAX_LENGTH = 50;

/** Maximum characters for a push notification body/message. */
export const PUSH_MESSAGE_MAX_LENGTH = 100;
