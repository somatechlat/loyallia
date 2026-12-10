/**
 * Unit tests for BackDesignTab component (SRS-003 Section 8.7).
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { BackDesignTab } from '@/components/wallet/studio/BackDesignTab';
import type { BackContent, AppleSpecificConfig, GoogleSpecificConfig } from '@/components/wallet/types/unified-state';

function createMockBackContent(overrides: Partial<BackContent> = {}): BackContent {
  return {
    fields: [],
    links: [],
    detailImages: [],
    ...overrides,
  };
}

function createMockAppleConfig(overrides: Partial<AppleSpecificConfig> = {}): AppleSpecificConfig {
  return {
    passStyle: 'generic',
    description: '',
    organizationName: 'Loyallia',
    nfc: { enabled: false, requiresAuthentication: false },
    locations: [],
    beacons: [],
    suppressStripShine: true,
    sharingProhibited: false,
    voided: false,
    ...overrides,
  };
}

function createMockGoogleConfig(overrides: Partial<GoogleSpecificConfig> = {}): GoogleSpecificConfig {
  return {
    passType: 'LoyaltyClass',
    programName: 'Loyallia Rewards',
    hexBackgroundColor: '#1A1A1A',
    reviewStatus: 'UNDER_REVIEW',
    allowMultipleUsers: 'ONE_USER_ALL_DEVICES',
    messages: [],
    notifyPreference: true,
    ...overrides,
  };
}

describe('BackDesignTab', () => {
  const baseProps = {
    backContent: createMockBackContent(),
    onUpdateBackContent: vi.fn(),
    appleConfig: createMockAppleConfig(),
    googleConfig: createMockGoogleConfig(),
    onUpdateGoogleConfig: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders all 4 sections', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    expect(screen.getByText('Campos del Reverso')).toBeDefined();
    expect(screen.getByText('Enlaces Rápidos')).toBeDefined();
    expect(screen.getByText('Enlace a la App')).toBeDefined();
    expect(screen.getByText(/Imágenes en Detalles/i)).toBeDefined();
  });

  it('renders empty state for back fields', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    expect(screen.getByText('Sin campos')).toBeDefined();
  });

  it('adds a back field when clicking add button', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    const addBtns = screen.getAllByRole('button', { name: /Añadir campo/i });
    fireEvent.click(addBtns[0]!);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledOnce();
    const callArg = baseProps.onUpdateBackContent.mock.calls[0]![0] as { fields: unknown[] };
    expect(callArg.fields).toHaveLength(1);
    expect(callArg.fields[0]).toMatchObject({ label: '', value: '', isLink: false });
  });

  it('renders existing back fields with label and value inputs', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          backContent={createMockBackContent({
            fields: [
              { id: 'bf-1', label: 'Términos', value: 'Válido 30 días', isLink: false, order: 0 },
            ],
          })}
        />
      </I18nProvider>
    );
    const inputs = screen.getAllByDisplayValue(/Términos|Válido 30 días/);
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });

  it('deletes a back field', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          backContent={createMockBackContent({
            fields: [
              { id: 'bf-1', label: 'Términos', value: 'Válido', isLink: false, order: 0 },
            ],
          })}
        />
      </I18nProvider>
    );
    const deleteBtn = screen.getByRole('button', { name: /Eliminar campo/i });
    fireEvent.click(deleteBtn);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledWith({ fields: [] });
  });

  it('shows link inputs when link toggle is enabled', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          backContent={createMockBackContent({
            fields: [
              { id: 'bf-1', label: 'Web', value: 'Visítanos', isLink: true, linkUrl: 'https://example.com', linkType: 'website', order: 0 },
            ],
          })}
        />
      </I18nProvider>
    );
    expect(screen.getByDisplayValue('https://example.com')).toBeDefined();
    expect(screen.getByRole('combobox')).toBeDefined();
  });

  it('toggles quick links and adds them to state', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    // Select semantically: section order and checkbox positions shift when
    // new toggles (e.g. the Google info module) are added.
    const sitioWebCheckbox = screen.getByRole('checkbox', { name: /Sitio Web/i });
    fireEvent.click(sitioWebCheckbox);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalled();
    const callArg = baseProps.onUpdateBackContent.mock.calls[0]![0] as { links: unknown[] };
    expect(callArg.links).toHaveLength(1);
    expect(callArg.links[0]).toMatchObject({ label: 'Sitio Web', type: 'website' });
  });

  it('updates quick link URL when typed', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          backContent={createMockBackContent({
            links: [{ id: 'l1', type: 'website', url: 'https://old.com', label: 'Sitio Web' }],
          })}
        />
      </I18nProvider>
    );
    const urlInput = screen.getByDisplayValue('https://old.com');
    fireEvent.change(urlInput, { target: { value: 'https://new.com' } });
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledWith({
      links: [{ id: 'l1', type: 'website', url: 'https://new.com', label: 'Sitio Web' }],
    });
  });

  it('adds custom link via "Añadir enlace" button', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    const addBtn = screen.getByRole('button', { name: /Añadir enlace/i });
    fireEvent.click(addBtn);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledOnce();
    const callArg = baseProps.onUpdateBackContent.mock.calls[0]![0] as { links: unknown[] };
    expect(callArg.links).toHaveLength(1);
  });

  it('toggles app link section and initializes appLink object', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    const checkbox = screen.getByRole('checkbox', { name: /Abrir en app/i });
    fireEvent.click(checkbox);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledWith(
      expect.objectContaining({ appLink: expect.objectContaining({ iosAppLink: '' }) })
    );
  });

  it('shows Apple and Google app link inputs when enabled', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          backContent={createMockBackContent({
            appLink: { iosAppLink: '', androidAppPackage: '', androidAppLink: '' },
          })}
        />
      </I18nProvider>
    );
    expect(screen.getByPlaceholderText(/apps.apple.com/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/com.app/i)).toBeDefined();
  });

  it('shows Google Wallet badge for detail images', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    expect(screen.getByText('Google')).toBeDefined();
  });

  it('adds detail image when clicking add button', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    // There are multiple "Añadir campo" buttons (back fields + detail images).
    // The second one is in the detail images section.
    const addBtns = screen.getAllByRole('button', { name: /Añadir campo/i });
    fireEvent.click(addBtns[addBtns.length - 1]!);
    expect(baseProps.onUpdateBackContent).toHaveBeenCalledOnce();
    const callArg = baseProps.onUpdateBackContent.mock.calls[0]![0] as { detailImages: unknown[] };
    expect(callArg.detailImages).toHaveLength(1);
  });

  /* ── Google info module (INF-03) ─────────────────────────────── */

  it('renders the Google info module section', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    expect(screen.getByText('Módulo de Información (Google)')).toBeDefined();
    expect(screen.getByRole('checkbox', { name: /Activar módulo de información/i })).toBeDefined();
  });

  it('enables the info module with last-update display defaulted on', () => {
    render(<I18nProvider><BackDesignTab {...baseProps} /></I18nProvider>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Activar módulo de información/i }));
    expect(baseProps.onUpdateGoogleConfig).toHaveBeenCalledWith({
      infoModule: { enabled: true, showLastUpdateTime: true },
    });
  });

  it('toggles the last update date when the module is enabled', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          googleConfig={createMockGoogleConfig({ infoModule: { enabled: true, showLastUpdateTime: true } })}
        />
      </I18nProvider>
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /Mostrar fecha de última actualización/i }));
    expect(baseProps.onUpdateGoogleConfig).toHaveBeenCalledWith({
      infoModule: { enabled: true, showLastUpdateTime: false },
    });
  });

  it('previews enabled card-info fields as module rows with resolved values', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          googleConfig={createMockGoogleConfig({ infoModule: { enabled: true, showLastUpdateTime: false } })}
          backContent={createMockBackContent({
            fields: [
              { id: 'card-info-total_visits', label: 'Visitas totales', value: '{total_visits}', isLink: false, order: 0 },
              { id: 'card-info-terms', label: 'Términos de uso', value: '{terms}', isLink: false, order: 1 },
              { id: 'card-info-points_balance', label: 'Balance de puntos', value: '{points_balance}', isLink: false, order: 2 },
            ],
          })}
        />
      </I18nProvider>
    );
    const rowsPreview = screen.getByTestId('google-info-module-rows');
    // Rows pair two columns each: 3 fields → 2 rows.
    expect(rowsPreview.querySelectorAll('div.grid.grid-cols-2')).toHaveLength(2);
    expect(within(rowsPreview).getByText('Visitas totales')).toBeDefined();
    expect(within(rowsPreview).getByText('Balance de puntos')).toBeDefined();
    // Values render resolved through the preview context (WD-5: zero-state
    // until real data exists), never as raw {token} templates.
    expect(within(rowsPreview).queryByText('{total_visits}')).toBeNull();
    expect(within(rowsPreview).queryByText('{points_balance}')).toBeNull();
    expect(within(rowsPreview).getAllByText('0').length).toBeGreaterThanOrEqual(1);
  });

  it('shows the empty hint when no card-info fields are enabled', () => {
    render(
      <I18nProvider>
        <BackDesignTab
          {...baseProps}
          googleConfig={createMockGoogleConfig({ infoModule: { enabled: true, showLastUpdateTime: true } })}
        />
      </I18nProvider>
    );
    expect(screen.getByText('Activa los campos de Información de Tarjeta para llenar el módulo.')).toBeDefined();
    expect(screen.queryByRole('checkbox', { name: /Mostrar fecha de última actualización/i })).toBeDefined();
  });
});

describe('BackDesignTab card-info toggles (INF-02 vocabulary)', () => {
  const props = {
    backContent: createMockBackContent(),
    onUpdateBackContent: vi.fn(),
    appleConfig: createMockAppleConfig(),
    googleConfig: createMockGoogleConfig(),
    onUpdateGoogleConfig: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('creates a back field with the display label and runtime token', () => {
    render(
      <I18nProvider>
        <BackDesignTab {...props} />
      </I18nProvider>
    );

    // New §11 toggle (B.7.4 "puntos de la próxima recompensa").
    const pointsCheckbox = screen.getByText('Puntos de la próxima recompensa').closest('label')!.querySelector('input')!;
    fireEvent.click(pointsCheckbox);
    expect(props.onUpdateBackContent).toHaveBeenCalledWith({
      fields: [
        expect.objectContaining({
          id: 'card-info-points_to_next_reward',
          label: 'Puntos de la próxima recompensa',
          value: '{points_to_next_reward}',
        }),
      ],
    });

    // snake_case ids must use the catalog label, never leak the raw i18n key.
    const rewardCheckbox = screen.getByText('Siguiente recompensa').closest('label')!.querySelector('input')!;
    fireEvent.click(rewardCheckbox);
    const lastCall = props.onUpdateBackContent.mock.calls.at(-1)![0] as { fields: Array<Record<string, unknown>> };
    expect(lastCall.fields[0]).toMatchObject({
      id: 'card-info-next_reward',
      label: 'Siguiente recompensa',
      value: '{next_reward}',
    });

    const levelsCheckbox = screen.getByText('Descripción de cada nivel').closest('label')!.querySelector('input')!;
    fireEvent.click(levelsCheckbox);
    const levelsCall = props.onUpdateBackContent.mock.calls.at(-1)![0] as { fields: Array<Record<string, unknown>> };
    expect(levelsCall.fields.at(-1)).toMatchObject({
      id: 'card-info-reward_level_descriptions',
      value: '{reward_level_descriptions}',
    });
  });
});
