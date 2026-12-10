/**
 * Unit tests for ImagesTab component (SRS-003 Section 8.1).
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { ImagesTab } from '@/components/wallet/studio/ImagesTab';

// Mock the upload utility
vi.mock('@/lib/upload', () => ({
  uploadFile: vi.fn(),
}));

import { uploadFile } from '@/lib/upload';

const mockedUploadFile = vi.mocked(uploadFile);

function renderWithI18n(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:mock-url'),
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal('Image', class MockImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = 200;
    naturalHeight = 200;
    set src(value: string) {
      this._src = value;
      setTimeout(() => this.onload?.(), 0);
    }
    get src() { return this._src; }
    private _src = '';
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const blob = new Blob(['x'.repeat(sizeBytes)], { type });
  return new File([blob], name, { type });
}

function createFileList(files: File[]): FileList {
  return {
    length: files.length,
    item: (index: number) => files[index] ?? null,
    [Symbol.iterator]: function* () {
      for (let i = 0; i < files.length; i++) {
        yield files[i];
      }
    },
    ...files,
  } as unknown as FileList;
}

function setFilesOnInput(input: HTMLInputElement, files: File[]) {
  const fileList = createFileList(files);
  Object.defineProperty(input, 'files', {
    value: fileList,
    writable: false,
  });
  fireEvent.change(input);
}

describe('ImagesTab', () => {
  const baseProps = {
    images: {},
    onUpdateImages: vi.fn(),
  };

  it('renders all 3 sections', () => {
    renderWithI18n(<ImagesTab {...baseProps} />);
    expect(screen.getByText(/LOGO DEL NEGOCIO/)).toBeDefined();
    expect(screen.getByText(/IMAGEN PRINCIPAL \(Strip \/ Hero\)/)).toBeDefined();
    expect(screen.getByText(/IMÁGENES ADICIONALES/)).toBeDefined();
  });

  it('renders logo upload zone with correct labels', () => {
    renderWithI18n(<ImagesTab {...baseProps} />);
    expect(screen.getByText('Arrastra una imagen o haz click')).toBeDefined();
    const formatTexts = screen.getAllByText(/Formato: PNG/);
    expect(formatTexts.length).toBeGreaterThanOrEqual(2); // logo + strip zones
    expect(screen.getAllByText(/Tamaño máximo: 25 MB/).length).toBeGreaterThanOrEqual(2);
  });

  it('renders strip upload zone with correct label', () => {
    renderWithI18n(<ImagesTab {...baseProps} />);
    expect(screen.getByText('Arrastra una imagen panorámica')).toBeDefined();
  });

  it('renders additional image rows', () => {
    renderWithI18n(<ImagesTab {...baseProps} />);
    expect(screen.getByText('Icono Apple')).toBeDefined();
    expect(screen.getByText('58×58 px, mostrado en notificaciones')).toBeDefined();
    expect(screen.getByText('Miniatura')).toBeDefined();
    expect(screen.getByText('Fondo')).toBeDefined();
    expect(screen.getByText('Wide Logo')).toBeDefined();
  });

  it('shows one contextual AI icon-button per uploaded image, not full CTAs', () => {
    const onOpenAI = vi.fn();
    renderWithI18n(
      <ImagesTab
        images={{
          logo: { url: 'https://cdn.example.com/logo.png', width: 200, height: 200 },
          strip: { url: 'https://cdn.example.com/strip.png', width: 400, height: 130 },
        }}
        onUpdateImages={vi.fn()}
        onOpenAI={onOpenAI}
      />
    );
    const contextual = screen.getAllByTestId('image-enhance-ai');
    expect(contextual).toHaveLength(2);
    // icon buttons, not full "Enhance with AI" CTAs
    for (const btn of contextual) {
      expect(btn.textContent?.trim() ?? '').toBe('');
      expect(btn.getAttribute('aria-label')).toBeTruthy();
    }
    expect(screen.queryByTestId('ai-launcher')).toBeNull();
    fireEvent.click(contextual[0]);
    expect(onOpenAI).toHaveBeenCalledTimes(1);
  });

  it('calls onUpdateImages when logo uploaded with auto-generate enabled', async () => {
    const onUpdateImages = vi.fn();
    mockedUploadFile.mockResolvedValueOnce('https://cdn.example.com/logo.png');

    renderWithI18n(<ImagesTab images={{}} onUpdateImages={onUpdateImages} />);

    const file = createMockFile('logo.png', 'image/png', 1024);
    const inputs = document.querySelectorAll('input[type="file"]');
    setFilesOnInput(inputs[0] as HTMLInputElement, [file]);

    await waitFor(() => {
      expect(mockedUploadFile).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(onUpdateImages).toHaveBeenCalledWith({
        logo: { url: 'https://cdn.example.com/logo.png', width: 200, height: 200 },
        logo2x: { url: 'https://cdn.example.com/logo.png', width: 200, height: 200 },
        logo3x: { url: 'https://cdn.example.com/logo.png', width: 200, height: 200 },
      });
    });
  });

  it('calls onUpdateImages when strip uploaded with auto-generate enabled', async () => {
    const onUpdateImages = vi.fn();
    mockedUploadFile.mockResolvedValueOnce('https://cdn.example.com/strip.png');

    renderWithI18n(<ImagesTab images={{}} onUpdateImages={onUpdateImages} />);

    const file = createMockFile('strip.png', 'image/png', 1024);
    const inputs = document.querySelectorAll('input[type="file"]');
    setFilesOnInput(inputs[1] as HTMLInputElement, [file]);

    await waitFor(() => {
      expect(mockedUploadFile).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(onUpdateImages).toHaveBeenCalledWith({
        strip: { url: 'https://cdn.example.com/strip.png', width: 200, height: 200 },
        strip2x: { url: 'https://cdn.example.com/strip.png', width: 200, height: 200 },
        strip3x: { url: 'https://cdn.example.com/strip.png', width: 200, height: 200 },
        heroImage: { url: 'https://cdn.example.com/strip.png', width: 200, height: 200 },
      });
    });
  });

  it('calls onUpdateImages when icon uploaded', async () => {
    const onUpdateImages = vi.fn();
    mockedUploadFile.mockResolvedValueOnce('https://cdn.example.com/icon.png');

    renderWithI18n(<ImagesTab images={{}} onUpdateImages={onUpdateImages} />);

    const file = createMockFile('icon.png', 'image/png', 1024);
    const inputs = document.querySelectorAll('input[type="file"]');
    // Icon upload is the 3rd input (index 2)
    setFilesOnInput(inputs[2] as HTMLInputElement, [file]);

    await waitFor(() => {
      expect(mockedUploadFile).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(onUpdateImages).toHaveBeenCalledWith({
        icon: { url: 'https://cdn.example.com/icon.png', width: 200, height: 200 },
        icon2x: { url: 'https://cdn.example.com/icon.png', width: 200, height: 200 },
      });
    });
  });

  it('shows logo previews and action buttons after logo upload', () => {
    renderWithI18n(
      <ImagesTab
        images={{
          logo: { url: 'https://example.com/logo.png', width: 160, height: 50 },
        }}
        onUpdateImages={baseProps.onUpdateImages}
      />
    );
    expect(screen.getByText('Apple Rect')).toBeDefined();
    expect(screen.getByText('Google Circle')).toBeDefined();
    expect(screen.getByText('Original')).toBeDefined();
    expect(screen.getByText('160×50pt')).toBeDefined();
    expect(screen.getByText('660×660px')).toBeDefined();
    expect(screen.getByText('Full size')).toBeDefined();
    expect(screen.getByText('Eliminar')).toBeDefined();
    expect(screen.getByText('Reemplazar')).toBeDefined();
    // AI enhance button only exists when the launcher is wired (plan+role
    // gate: generation tools need the effective AI mode "full").
    expect(screen.queryByTestId('image-enhance-ai')).toBeNull();
  });

  it('shows strip previews with the binding role sizes (375×98pt / 1032×660px)', () => {
    renderWithI18n(
      <ImagesTab
        images={{
          strip: { url: 'https://example.com/strip.png', width: 1500, height: 400 },
        }}
        onUpdateImages={baseProps.onUpdateImages}
      />
    );
    expect(screen.getByText('Apple Strip')).toBeDefined();
    expect(screen.getByText('Google Hero')).toBeDefined();
    expect(screen.getByText('Original')).toBeDefined();
    expect(screen.getByText('375×98pt')).toBeDefined();
    expect(screen.getByText('1032×660px')).toBeDefined();
    expect(screen.getByText('Full size')).toBeDefined();
    // The strip pane must never show the logo role labels.
    expect(screen.queryByText('160×50pt')).toBeNull();
    expect(screen.queryByText('Google Circle')).toBeNull();
  });

  it('calls onUpdateImages with undefined when logo deleted', () => {
    const onUpdateImages = vi.fn();
    renderWithI18n(
      <ImagesTab
        images={{
          logo: { url: 'https://example.com/logo.png', width: 160, height: 50 },
        }}
        onUpdateImages={onUpdateImages}
      />
    );

    const deleteBtn = screen.getByText('Eliminar');
    fireEvent.click(deleteBtn);

    expect(onUpdateImages).toHaveBeenCalledWith({
      logo: undefined,
      logo2x: undefined,
      logo3x: undefined,
    });
  });

  it('renders platform helper text for strip section', () => {
    renderWithI18n(<ImagesTab {...baseProps} />);
    expect(screen.getByText(/Apple: Banner detrás de campos \(750×196 px\)/)).toBeDefined();
    expect(screen.getByText(/Google: Banner superior \(1032×660 px\)/)).toBeDefined();
  });

  it('renders auto-generate checkbox when logo exists', () => {
    renderWithI18n(
      <ImagesTab
        images={{
          logo: { url: 'https://example.com/logo.png', width: 160, height: 50 },
        }}
        onUpdateImages={baseProps.onUpdateImages}
      />
    );
    expect(screen.getByLabelText('Auto-generar @2x y @3x para Apple')).toBeDefined();
  });
});
