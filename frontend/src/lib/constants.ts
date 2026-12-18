/** Build a WhatsApp share link via a configurable base URL (no hardcoded fallback) */
export function getWhatsAppShareUrl(text: string): string {
  const base = process.env.NEXT_PUBLIC_WHATSAPP_SHARE_URL || '';
  if (!base) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }
  return `${base}/?text=${encodeURIComponent(text)}`;
}

/**
 * Geocoding goes through the platform's same-origin proxy
 * (/api/v1/geo/search + /api/v1/geo/reverse), never directly to Nominatim
 * from the browser: the production CSP `connect-src` blocks external
 * geocoding hosts and the search box would die with a connection error. The
 * upstream Nominatim instance is configured server-side.
 */
export const GEO_SEARCH_PATH = '/api/v1/geo/search/';
export const GEO_REVERSE_PATH = '/api/v1/geo/reverse/';

/** Leaflet marker/layers icon prefix — served from our own frontend (/public/leaflet). */
export const LEAFLET_ICON_URL = process.env.NEXT_PUBLIC_LEAFLET_ICON_URL || '/leaflet';

/**
 * @description Build the geo-proxy forward-geocoding (search) URL.
 * @param {string} query - Address query
 * @returns {string} Same-origin relative search URL
 */
export function buildGeoSearchUrl(query: string): string {
  return `${GEO_SEARCH_PATH}?q=${encodeURIComponent(query)}`;
}

/**
 * @description Build the geo-proxy reverse-geocoding URL.
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {string} Same-origin relative reverse URL
 */
export function buildGeoReverseUrl(lat: number, lng: number): string {
  return `${GEO_REVERSE_PATH}?lat=${lat}&lon=${lng}`;
}

/** App-wide numeric constants to replace magic numbers */
export const APP_CONFIG = {
  /** QR code image size in pixels */
  QR_CODE_SIZE: 280,
  /** Default automation cooldown in hours */
  DEFAULT_COOLDOWN_HOURS: 24,
  /** Long-running operation timeout (export/delete) in ms */
  LONG_OPERATION_TIMEOUT: 120_000,
  /** Toast notification duration in ms */
  TOAST_DURATION: 4000,
  /** Impersonation session max duration in ms (1 hour) */
  MAX_IMPERSONATION_MS: 60 * 60 * 1000,
  /** Sidebar nav polling interval in ms */
  NAV_POLL_INTERVAL_MS: 30000,
  /** Token refresh buffer before expiry in ms (5 minutes) */
  TOKEN_REFRESH_BUFFER_MS: 5 * 60 * 1000,
  /** Minimum token refresh interval in ms (30 seconds) */
  MIN_REFRESH_INTERVAL_MS: 30 * 1000,
  /** Focus restoration delay after modal close in ms */
  FOCUS_RESTORE_DELAY_MS: 50,
  /** Modal focus trap initial delay in ms */
  MODAL_FOCUS_DELAY_MS: 100,
  /** Page size for paginated lists */
  PAGE_SIZE: 20,
} as const;

