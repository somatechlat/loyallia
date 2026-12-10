/**
 * Images tab content for the Wallet Pass Studio sidebar.
 *
 * SRS-003 Section 8.1 — Logo, Strip / Hero, and Additional Images.
 */

'use client';

import React, { useCallback, useRef, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useI18n } from '@/lib/i18n';
import { uploadFile } from '@/lib/upload';
import type { ImageAsset, WalletImages } from '@/components/wallet/types/unified-state';
import { ImageCropEditor } from './ImageCropEditor';

export interface ImagesTabProps {
  images: WalletImages;
  onUpdateImages: (images: Partial<WalletImages>) => void;
  onOpenAI?: () => void;
  /** Card type for conditional image slot rendering */
  cardType?: string;
}

/* ------------------------------------------------------------------ */
/*  Inline SVG Icons                                                  */
/* ------------------------------------------------------------------ */

function TrashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function RefreshIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function SparklesIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
    </svg>
  );
}

function UploadCloudIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
      <path d="M12 12v9" />
      <path d="m16 16-4-4-4 4" />
    </svg>
  );
}

function ImageIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function PlusIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function SpinnerIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function AlertIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

// B.7.2: only PNG uploads are accepted for wallet images; each slot shows its
// px dimensions and max file weight alongside (see the *Dimensions hints).
const DEFAULT_ACCEPT = '.png';
const DEFAULT_MAX_SIZE_MB = 25;
const RECOMMENDED_MAX_SIZE_MB = 5;

function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (file.type === 'image/svg+xml') {
      resolve({ width: 0, height: 0 });
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: 0, height: 0 });
    };
    img.src = objectUrl;
  });
}

async function uploadWalletImage(file: File): Promise<ImageAsset> {
  const url = await uploadFile(file, false);
  if (!url) throw new Error('UPLOAD_FAILED');
  const dimensions = await getImageDimensions(file);
  return { url, width: dimensions.width, height: dimensions.height };
}

interface ValidationResult {
  valid: boolean;
  errorKey?: string;
  errorVars?: Record<string, string | number>;
  warningKey?: string;
  warningVars?: Record<string, string | number>;
}

function validateFile(file: File, accept: string, maxSizeMB: number): ValidationResult {
  const allowed = accept.split(',').map((e) => e.trim().toLowerCase());
  const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
  const mime = file.type.toLowerCase();
  const isAllowed = allowed.includes(ext) || allowed.some((a) => mime.includes(a.replace('.', '')));
  if (!isAllowed) {
    return { valid: false, errorKey: 'wallet.studio.upload.invalidFormat', errorVars: { accept } };
  }
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return { valid: false, errorKey: 'wallet.studio.upload.fileTooBig', errorVars: { maxSize: maxSizeMB } };
  }
  const recommendedBytes = RECOMMENDED_MAX_SIZE_MB * 1024 * 1024;
  if (file.size > recommendedBytes) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: true,
      warningKey: 'wallet.studio.upload.largeFileWarning',
      warningVars: { size: sizeMB, recommended: RECOMMENDED_MAX_SIZE_MB },
    };
  }
  return { valid: true };
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                    */
/* ------------------------------------------------------------------ */

interface CropPreviewPaneProps {
  imageUrl: string;
  /**
   * 'logo': Apple wide-logo rect (160×50pt) + Google circle (660×660px).
   * 'strip': Apple strip rect (375×98pt) + Google hero rect (1032×660px) —
   * the binding role sizes the pass engine builds (ROLE_SIZES).
   */
  variant?: 'logo' | 'strip';
}

function CropPreviewPane({ imageUrl, variant = 'logo' }: CropPreviewPaneProps) {
  const { t } = useI18n();
  const isStrip = variant === 'strip';

  return (
    <div className="grid grid-cols-3 gap-2">
      {/* Apple */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-[9px] text-neutral-500 dark:text-neutral-400 font-medium">
          {t(isStrip ? 'wallet.studio.images.appleStrip' : 'wallet.studio.images.appleRect')}
        </span>
        <div
          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 overflow-hidden"
          style={{ aspectRatio: isStrip ? '375/98' : '160/50' }}
        >
          <img src={imageUrl} alt="Apple" className="w-full h-full object-contain" />
        </div>
        <span className="text-[9px] text-neutral-400 dark:text-neutral-500">
          {t(isStrip ? 'wallet.studio.images.appleStripSize' : 'wallet.studio.images.appleRectSize')}
        </span>
      </div>

      {/* Google */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-[9px] text-neutral-500 dark:text-neutral-400 font-medium">
          {t(isStrip ? 'wallet.studio.images.googleHero' : 'wallet.studio.images.googleCircle')}
        </span>
        {isStrip ? (
          <div
            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 overflow-hidden"
            style={{ aspectRatio: '1032/660' }}
          >
            <img src={imageUrl} alt="Google" className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="w-full aspect-square rounded-full border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
            <img src={imageUrl} alt="Google" className="w-full h-full object-cover" />
          </div>
        )}
        <span className="text-[9px] text-neutral-400 dark:text-neutral-500">
          {t(isStrip ? 'wallet.studio.images.googleHeroSize' : 'wallet.studio.images.googleCircleSize')}
        </span>
      </div>

      {/* Original */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-[9px] text-neutral-500 dark:text-neutral-400 font-medium">
          {t('wallet.studio.images.original')}
        </span>
        <div className="w-full aspect-square rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
          <img src={imageUrl} alt="Original" className="w-full h-full object-contain" />
        </div>
        <span className="text-[9px] text-neutral-400 dark:text-neutral-500">
          {t('wallet.studio.images.originalSize')}
        </span>
      </div>
    </div>
  );
}

interface UploadZoneProps {
  id: string;
  label: string;
  sublabel?: string;
  wide?: boolean;
  /** WYSIWYG fit for the crop editor — contain for logos, cover for photos. */
  fit?: 'cover' | 'contain';
  accept?: string;
  maxSizeMB?: number;
  value?: ImageAsset;
  onChange: (asset: ImageAsset | undefined) => void;
  onCropChange?: (crop: import('./ImageCropEditor').CropState) => void;
  cropState?: import('./ImageCropEditor').CropState;
  children?: React.ReactNode;
}

function UploadZone({ id, label, sublabel, wide, fit = 'cover', accept = DEFAULT_ACCEPT, maxSizeMB = DEFAULT_MAX_SIZE_MB, value, onChange, onCropChange, cropState, children }: UploadZoneProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const displayUrl = value?.url || localPreview || '';

  const revokeBlob = useCallback((url: string) => {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    const validation = validateFile(file, accept, maxSizeMB);
    if (!validation.valid) {
      setError(t(validation.errorKey!, validation.errorVars));
      return;
    }
    if (validation.warningKey) {
      toast(t(validation.warningKey, validation.warningVars), { icon: '!', duration: 6000 });
    }
    if (localPreview) revokeBlob(localPreview);
    const objectUrl = URL.createObjectURL(file);
    setLocalPreview(objectUrl);
    setUploading(true);
    try {
      const asset = await uploadWalletImage(file);
      onChange(asset);
    } catch (err: unknown) {
      console.error('[ImagesTab] Upload failed:', err);
      setError(t('wallet.studio.upload.uploadError'));
      revokeBlob(objectUrl);
      setLocalPreview(null);
    } finally {
      setUploading(false);
    }
  }, [accept, maxSizeMB, localPreview, revokeBlob, onChange, t]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    e.target.value = '';
  }, [handleFile]);

  useEffect(() => {
    if (value?.url && !value.url.startsWith('blob:') && localPreview) {
      revokeBlob(localPreview);
      setLocalPreview(null);
    }
  }, [value?.url, localPreview, revokeBlob]);

  return (
    <div className="space-y-1.5">
      <div
        onClick={() => { if (!uploading) inputRef.current?.click(); }}
        onDrop={onDrop}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        className={`
          relative cursor-pointer rounded-xl border-2 border-dashed transition-all overflow-hidden
          ${dragOver ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : displayUrl ? 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 hover:border-blue-400 dark:hover:border-blue-500' : 'border-neutral-300 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-800 hover:border-blue-400 dark:hover:border-blue-500'}
          ${displayUrl ? 'p-2' : wide ? 'py-6 px-3' : 'py-5 px-3'}
          ${uploading ? 'opacity-70 cursor-not-allowed' : ''}
        `}
      >
        {uploading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-neutral-50/80 dark:bg-neutral-800/80 z-10">
            <SpinnerIcon className="w-6 h-6 text-blue-500" />
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">{t('wallet.studio.upload.uploading')}</span>
          </div>
        )}

        {displayUrl ? (
          <img src={displayUrl} alt={label} className={`w-full object-contain rounded-lg ${wide ? 'h-14' : 'h-20'}`} />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-center">
            <ImageIcon className="w-6 h-6 text-neutral-400 dark:text-neutral-500" />
            <span className="text-[11px] text-neutral-600 dark:text-neutral-300 font-medium">{label}</span>
            {sublabel && <span className="text-[10px] text-neutral-400 dark:text-neutral-500">{sublabel}</span>}
            <span className="text-[9px] text-neutral-400 dark:text-neutral-500 font-mono">{t('wallet.studio.upload.formatHint', { maxSize: maxSizeMB })}</span>
            <span className="text-[9px] text-neutral-400 dark:text-neutral-500 font-mono">{t('wallet.studio.upload.maxSizeHint', { maxSize: maxSizeMB })}</span>
          </div>
        )}

        <input ref={inputRef} id={id} type="file" accept={accept} className="hidden" onChange={onInputChange} disabled={uploading} />
      </div>

      {/* Edit button + crop editor */}
      {displayUrl && !uploading && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowEditor(!showEditor)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
            {showEditor ? t('wallet.studio.upload.closeEditor') : t('wallet.studio.upload.editImage')}
          </button>
          {showEditor && (
            <ImageCropEditor
              imageUrl={displayUrl}
              aspectRatio={wide ? '375/98' : '1'}
              fit={fit}
              onChange={(crop) => onCropChange?.(crop)}
              initialState={cropState}
              dimensionGuide={
                sublabel
                  ? `${sublabel} · ${t('wallet.studio.upload.formatHint', { maxSize: maxSizeMB })}`
                  : t('wallet.studio.upload.formatHint', { maxSize: maxSizeMB })
              }
            />
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertIcon className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                    */
/* ------------------------------------------------------------------ */

export function ImagesTab({ images, onUpdateImages, onOpenAI, cardType }: ImagesTabProps) {
  const { t } = useI18n();
  const [autoGenerateVariants, setAutoGenerateVariants] = useState(true);

  const handleLogoUpload = useCallback((asset: ImageAsset | undefined) => {
    if (asset && autoGenerateVariants) {
      onUpdateImages({ logo: asset, logo2x: asset, logo3x: asset });
    } else {
      onUpdateImages({ logo: asset, logo2x: undefined, logo3x: undefined });
    }
  }, [onUpdateImages, autoGenerateVariants]);

  const handleLogoCrop = useCallback((crop: import('./ImageCropEditor').CropState) => {
    const current = images.logo;
    if (!current) return;
    const cropped = { ...current, crop };
    onUpdateImages({ logo: cropped, logo2x: cropped, logo3x: cropped });
  }, [images.logo, onUpdateImages]);

  const handleStripCrop = useCallback((crop: import('./ImageCropEditor').CropState) => {
    const current = images.strip;
    if (!current) return;
    const cropped = { ...current, crop };
    onUpdateImages({ strip: cropped, strip2x: cropped, strip3x: cropped, heroImage: cropped });
  }, [images.strip, onUpdateImages]);

  const handleStripUpload = useCallback((asset: ImageAsset | undefined) => {
    if (asset && autoGenerateVariants) {
      onUpdateImages({ strip: asset, strip2x: asset, strip3x: asset, heroImage: asset });
    } else {
      onUpdateImages({ strip: asset, strip2x: undefined, strip3x: undefined, heroImage: asset });
    }
  }, [onUpdateImages, autoGenerateVariants]);

  const handleLogoDelete = useCallback(() => {
    onUpdateImages({ logo: undefined, logo2x: undefined, logo3x: undefined });
  }, [onUpdateImages]);

  const handleStripDelete = useCallback(() => {
    onUpdateImages({ strip: undefined, strip2x: undefined, strip3x: undefined, heroImage: undefined });
  }, [onUpdateImages]);

  const handleAdditionalUpload = useCallback(async (file: File, type: 'icon' | 'thumbnail' | 'background' | 'wideLogo') => {
    const validation = validateFile(file, DEFAULT_ACCEPT, DEFAULT_MAX_SIZE_MB);
    if (!validation.valid) return;
    try {
      const asset = await uploadWalletImage(file);
      const patch: Partial<WalletImages> = {};
      if (type === 'icon') { patch.icon = asset; patch.icon2x = asset; }
      if (type === 'thumbnail') { patch.thumbnail = asset; patch.thumbnail2x = asset; }
      if (type === 'background') { patch.background = asset; }
      if (type === 'wideLogo') { patch.wideLogo = asset; }
      onUpdateImages(patch);
    } catch (err: unknown) {
      console.error('[ImagesTab] Additional image upload failed:', err);
    }
  }, [onUpdateImages, t]);

  // Card-type-specific image slots
  const isStamp = cardType === 'stamp';
  const isCoupon = cardType === 'coupon';

  // Stamp glyphs are picked as icon IDs in StampTab, not uploaded here.
  const stampImages = [
    { id: 'push-icon-upload', label: t('wallet.studio.images.pushIcon'), note: t('wallet.studio.images.pushIconDesc'), type: 'icon' as const },
    { id: 'stamp-bg-upload', label: t('wallet.studio.images.stampBackground'), note: t('wallet.studio.images.stampBackgroundDesc'), type: 'background' as const },
  ];

  const couponImages = [
    { id: 'coupon-central-upload', label: t('wallet.studio.images.couponCentral'), note: t('wallet.studio.images.couponCentralDesc'), type: 'background' as const },
    { id: 'push-icon-upload', label: t('wallet.studio.images.pushIcon'), note: t('wallet.studio.images.pushIconDesc'), type: 'icon' as const },
  ];

  const defaultImages = [
    { id: 'icon-upload', label: t('wallet.studio.images.iconApple'), note: t('wallet.studio.images.iconAppleDesc'), type: 'icon' as const },
    { id: 'thumbnail-upload', label: t('wallet.studio.images.thumbnail'), note: t('wallet.studio.images.thumbnailDesc'), type: 'thumbnail' as const },
    { id: 'background-upload', label: t('wallet.studio.images.background'), note: t('wallet.studio.images.backgroundDesc'), type: 'background' as const },
    { id: 'wide-logo-upload', label: t('wallet.studio.images.wideLogo'), note: t('wallet.studio.images.wideLogoDesc'), type: 'wideLogo' as const },
  ];

  const additionalImages = isStamp ? stampImages : isCoupon ? couponImages : defaultImages;

  return (
    <div className="space-y-3">
      {/* Section 1: LOGO */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2.5">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <UploadCloudIcon className="w-3.5 h-3.5" />
          {t('wallet.studio.images.logoTitle')}
        </h3>

        <UploadZone
          id="logo-upload"
          label={t('wallet.studio.upload.dragOrClick')}
          sublabel={t('wallet.studio.images.logoDimensions')}
          fit="contain"
          value={images.logo}
          onChange={handleLogoUpload}
          onCropChange={handleLogoCrop}
          cropState={images.logo?.crop}
        />

        {!images.logo && (
          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg px-2.5 py-1.5">
            <AlertIcon className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{t('wallet.studio.images.logoRequired')}</span>
          </div>
        )}

        {images.logo && (
          <>
            <CropPreviewPane imageUrl={images.logo.url} variant="logo" />

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoGenerateVariants}
                onChange={(e) => setAutoGenerateVariants(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-[11px] text-neutral-700 dark:text-neutral-200">{t('wallet.studio.images.autoGenerate')}</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogoDelete}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
              >
                <TrashIcon className="w-3 h-3" />
                {t('wallet.studio.images.delete')}
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('logo-upload')?.click()}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <RefreshIcon className="w-3 h-3" />
                {t('wallet.studio.images.replace')}
              </button>
              {onOpenAI && (
                <button
                  type="button"
                  onClick={onOpenAI}
                  data-testid="image-enhance-ai"
                  aria-label={t('wallet.studio.images.enhanceAI')}
                  title={t('wallet.studio.images.enhanceAI')}
                  className="inline-flex items-center justify-center w-7 h-7 text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/30 rounded-lg transition-colors"
                >
                  <SparklesIcon className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Section 2: STRIP / HERO */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5" />
          {t('wallet.studio.images.heroTitle')}
        </h3>
        <UploadZone
          id="strip-upload"
          label={t('wallet.studio.upload.dragPanoramic')}
          sublabel={t('wallet.studio.images.stripDimensions')}
          wide
          fit="cover"
          value={images.strip ?? images.heroImage}
          onChange={handleStripUpload}
          onCropChange={handleStripCrop}
          cropState={images.strip?.crop}
        />

        {images.strip && (
          <CropPreviewPane imageUrl={images.strip.url} variant="strip" />
        )}

        {images.strip && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStripDelete}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
            >
              <TrashIcon className="w-3 h-3" />
              {t('wallet.studio.images.delete')}
            </button>
            <button
              type="button"
              onClick={() => document.getElementById('strip-upload')?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <RefreshIcon className="w-3 h-3" />
              {t('wallet.studio.images.replace')}
            </button>
            {onOpenAI && (
              <button
                type="button"
                onClick={onOpenAI}
                data-testid="image-enhance-ai"
                aria-label={t('wallet.studio.images.enhanceAI')}
                title={t('wallet.studio.images.enhanceAI')}
                className="inline-flex items-center justify-center w-7 h-7 text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:hover:bg-violet-900/30 rounded-lg transition-colors"
              >
                <SparklesIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex gap-3 text-[10px] text-neutral-500 dark:text-neutral-400">
          <span>{t('wallet.studio.images.stripAppleHelp')}</span>
          <span>{t('wallet.studio.images.stripGoogleHelp')}</span>
        </div>
      </section>

      {/* Section 3: ADDITIONAL IMAGES */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <SparklesIcon className="w-3.5 h-3.5" />
          {t('wallet.studio.images.additionalTitle')}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {additionalImages.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => document.getElementById(item.id)?.click()}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors flex-shrink-0"
              >
                <PlusIcon className="w-3 h-3" />
                {item.label}
              </button>
              <span className="text-[9px] text-neutral-400 dark:text-neutral-500">{item.note}</span>
              <input
                id={item.id}
                type="file"
                accept={DEFAULT_ACCEPT}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    await handleAdditionalUpload(f, item.type);
                  }
                  e.target.value = '';
                }}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
