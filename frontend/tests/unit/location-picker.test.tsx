/**
 * LocationPicker — maps defaults, geo-proxy wiring and pin visibility.
 *
 * Regression coverage for the broken-map bug (QA 15/12 + 18/12): the browser
 * must NEVER call an external geocoding host directly (the production CSP
 * `connect-src` blocks it and the search box dies with a connection error).
 * Search and reverse geocoding go through the platform's same-origin proxy
 * (/api/v1/geo/search + /api/v1/geo/reverse), which returns the slim shape
 * {results: [{lat, lon, display_name}]} and holds the upstream Nominatim
 * configuration server-side. The map must ALWAYS render with safe defaults,
 * search failures surface inline, and a pin must always be visible (default
 * center before any coordinates are set).
 *
 * react-leaflet is stubbed so this test exercises OUR logic, not Leaflet's
 * canvas. The pure helpers (proxy URL builders) are tested directly.
 */
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

import { I18nProvider } from '@/lib/i18n';
import { buildGeoSearchUrl, buildGeoReverseUrl } from '@/lib/constants';
import LocationPicker from '@/components/maps/LocationPicker';

vi.mock('leaflet', () => {
  function MarkerMock() {}
  MarkerMock.prototype.options = {};
  return {
    default: { icon: () => ({}), Marker: MarkerMock },
    icon: () => ({}),
    Marker: MarkerMock,
  };
});

/** Captures the click handler registered through useMapEvents. */
let capturedMapEvents: { click?: (e: { latlng: { lat: number; lng: number } }) => void } | null = null;

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="mock-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ position, children }: { position: [number, number]; children?: React.ReactNode }) => (
    <div data-testid="mock-marker" data-lat={position[0]} data-lng={position[1]}>
      {children}
    </div>
  ),
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useMapEvents: (handlers: { click?: (e: { latlng: { lat: number; lng: number } }) => void }) => {
    capturedMapEvents = handlers;
    return null;
  },
  useMap: () => ({ flyTo: vi.fn() }),
}));

const ENV_KEYS = ['NEXT_PUBLIC_LEAFLET_ICON_URL'] as const;

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nProvider>{children}</I18nProvider>
);

function renderPicker(lat: number | null = null, lng: number | null = null, onChange = vi.fn()) {
  render(
    <Wrapper>
      <LocationPicker lat={lat} lng={lng} onChange={onChange} />
    </Wrapper>
  );
  return { onChange };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_LEAFLET_ICON_URL = 'https://cdn.example.test/leaflet';
  capturedMapEvents = null;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) delete process.env[key];
});

describe('geo proxy URL builders (CSP-safe)', () => {
  it('builds a same-origin search URL with the encoded address — never an external host', () => {
    const url = buildGeoSearchUrl('Av. Siempre Viva 742, Quito');
    expect(url).toBe('/api/v1/geo/search/?q=Av.%20Siempre%20Viva%20742%2C%20Quito');
    expect(url.startsWith('/api/v1/geo/search/')).toBe(true);
  });

  it('builds a same-origin reverse URL with coordinates', () => {
    expect(buildGeoReverseUrl(-0.18, -78.47)).toBe('/api/v1/geo/reverse/?lat=-0.18&lon=-78.47');
  });

  it('never emits a protocol or host (the production CSP would block it)', () => {
    for (const url of [buildGeoSearchUrl('Quito'), buildGeoReverseUrl(-0.18, -78.47)]) {
      expect(url.includes('http')).toBe(false);
      expect(url.startsWith('/api/v1/geo/')).toBe(true);
    }
  });
});

describe('maps config defaults', () => {
  it('falls back to locally served Leaflet icons when env vars are missing', async () => {
    for (const key of ENV_KEYS) delete process.env[key];
    vi.resetModules();
    const mod = await import('@/lib/constants');
    expect(mod.LEAFLET_ICON_URL).toBe('/leaflet');
  });

  it('honours the Leaflet icon env override', async () => {
    vi.resetModules();
    const mod = await import('@/lib/constants');
    expect(mod.LEAFLET_ICON_URL).toBe('https://cdn.example.test/leaflet');
  });
});

describe('LocationPicker always renders with defaults', () => {
  it('renders the map even when no map env vars are set', () => {
    for (const key of ENV_KEYS) delete process.env[key];
    renderPicker();
    expect(screen.getByTestId('mock-map')).toBeTruthy();
    // The old blocking configuration notice must never come back.
    expect(screen.queryByTestId('maps-config-error')).toBeNull();
  });

  it('renders the map when the env vars are configured', () => {
    renderPicker();
    expect(screen.queryByTestId('maps-config-error')).toBeNull();
    expect(screen.getByTestId('mock-map')).toBeTruthy();
  });
});

describe('LocationPicker pin visibility', () => {
  it('always shows a default pin at the map center when no coordinates are set', () => {
    renderPicker(null, null);
    const marker = screen.getByTestId('mock-marker');
    expect(marker.getAttribute('data-lat')).toBe('-1.8312');
    expect(marker.getAttribute('data-lng')).toBe('-78.1834');
  });

  it('keeps the pin visible once coordinates are set', () => {
    renderPicker(-0.2, -78.5);
    const marker = screen.getByTestId('mock-marker');
    expect(marker.getAttribute('data-lat')).toBe('-0.2');
    expect(marker.getAttribute('data-lng')).toBe('-78.5');
  });
});

describe('LocationPicker search goes through the geo proxy', () => {
  it('searches via /api/v1/geo/search/ and maps the slim results shape', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ display_name: 'Av. Siempre Viva 742, Quito, Ecuador', lat: -0.1801, lon: -78.4687 }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { onChange } = renderPicker();
    const input = screen.getByPlaceholderText('Buscar dirección en Ecuador...');
    fireEvent.change(input, { target: { value: 'Siempre Viva' } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/geo/search/?q=Siempre%20Viva');

    const resultButton = await screen.findByText('Av. Siempre Viva 742, Quito, Ecuador', {}, { timeout: 3000 });
    fireEvent.click(resultButton);
    expect(onChange).toHaveBeenCalledWith(-0.1801, -78.4687, 'Av. Siempre Viva 742, Quito, Ecuador');
  });

  it('surfaces search errors inline instead of silently emptying results', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);
    renderPicker();
    const input = screen.getByPlaceholderText('Buscar dirección en Ecuador...');
    fireEvent.change(input, { target: { value: 'Av. Siempre Viva 742' } });

    await waitFor(() => expect(screen.getByTestId('maps-search-error')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByTestId('maps-search-error').textContent).toContain('No se pudo buscar la dirección');
  });

  it('shows the no-results message on an empty slim payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) });
    vi.stubGlobal('fetch', fetchMock);
    renderPicker();
    const input = screen.getByPlaceholderText('Buscar dirección en Ecuador...');
    fireEvent.change(input, { target: { value: 'zzzz sin resultados' } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('maps-search-error')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByTestId('maps-search-error').textContent).toContain('No se encontraron');
  });

  it('Enter selects the first result without clicking', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ display_name: 'Plaza Foch, Quito, Ecuador', lat: -0.21, lon: -78.49 }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { onChange } = renderPicker();
    const input = screen.getByPlaceholderText('Buscar dirección en Ecuador...');
    fireEvent.change(input, { target: { value: 'Plaza Foch' } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await waitFor(() => expect(screen.getByText('Plaza Foch, Quito, Ecuador')).toBeTruthy(), { timeout: 3000 });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(-0.21, -78.49, 'Plaza Foch, Quito, Ecuador');
  });
});

describe('LocationPicker reverse geocoding goes through the geo proxy', () => {
  it('map click reverse-geocodes via /api/v1/geo/reverse/ and keeps the address', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ display_name: 'Av. República de El Salvador, Quito, Ecuador', lat: -0.19, lon: -78.48 }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { onChange } = renderPicker();

    capturedMapEvents!.click!({ latlng: { lat: -0.19, lng: -78.48 } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/geo/reverse/?lat=-0.19&lon=-78.48');
    expect(onChange).toHaveBeenCalledWith(
      -0.19,
      -78.48,
      'Av. República de El Salvador, Quito, Ecuador',
    );
  });

  it('reverse failure still sets the coordinates and surfaces the error', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);
    const { onChange } = renderPicker();

    capturedMapEvents!.click!({ latlng: { lat: -0.2, lng: -78.5 } });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(-0.2, -78.5), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('maps-search-error')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByTestId('maps-search-error').textContent).toContain('No se pudo obtener');
  });
});
