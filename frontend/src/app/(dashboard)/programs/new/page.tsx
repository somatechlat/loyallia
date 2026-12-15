'use client';
import { useState, useEffect, useRef } from 'react';
import { programsApi } from '@/lib/api';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { QRCodeSVG } from 'qrcode.react';
import { getWhatsAppShareUrl } from '@/lib/constants';
import { DRAFT_KEYS, useDraftRecovery, persistSessionState } from '@/hooks/useSessionRecovery';
import { buildEnrollFields } from '@/components/enroll/enrollFormFields';
import { NumberInput } from '@/components/ui/NumberInput';

import {
  CardTypeIcon, CARD_TYPES, CARD_TYPE_LABEL_KEYS, defaultMeta,
} from '@/components/programs/constants';

import TypeConfig from '@/components/programs/TypeConfig';
import CardTypeMiniPreview from '@/components/programs/CardTypeMiniPreview';
import WalletPreviewContent, { type PreviewWalletDesign } from '@/components/programs/WalletPreviewContent';
import { WalletDesignerOverlay } from '@/components/wallet/studio/WalletDesignerOverlay';
import type { WalletPassStudioState, CardType } from '@/components/wallet/types/unified-state';
import { createDefaultState, makeDefaultStateFor } from '@/hooks/useWalletStudio';
import { mergeWizardMetaIntoCardTypeConfig, wizardMetaFromCardTypeConfig } from '@/components/wallet/serialization';
import { buildProgramCreatePayload } from '@/components/programs/createPayload';
import FormBuilder, { type FormField } from '@/components/programs/FormBuilder';
import StepBar from '@/components/programs/new/StepBar';
import ProgramReviewStep from '@/components/programs/new/ProgramReviewStep';
import LocationPlanNotice from '@/components/locations/LocationPlanNotice';
import { programDraftSaveSchema, programWizardStep0Schema, programWizardStep2Schema } from '@/lib/validations';
import { couponDateIssues } from '@/lib/coupon-dates';
import type { ZodError } from 'zod';

/** Convert a WalletPassStudioState into the flat preview shape WalletPreviewContent expects. */
function toPreviewDesign(state: WalletPassStudioState): PreviewWalletDesign {
  return {
    provider: state.ui.platformView === 'google' ? 'google' : 'apple',
    appleLogoUrl: state.images.logo?.url,
    appleStripUrl: state.images.strip?.url,
    googleProgramLogoUrl: state.images.logo?.url,
    googleHeroImageUrl: state.images.heroImage?.url ?? state.images.strip?.url,
    imageCrops: {
      logo: state.images.logo?.crop,
      strip: state.images.strip?.crop,
      heroImage: state.images.heroImage?.crop,
    },
    colors: {
      background: state.colors.background,
      foreground: state.colors.foreground,
    },
    name: state.name,
    fields: state.fields,
    cardTypeConfig: state.cardTypeConfig,
    barcode: state.barcode,
  };
}

/**
 * Shared Apple/Google switch. One control shape, used wherever the wizard
 * previews a wallet. The studio toolbar keeps its own copy when the designer
 * is open — same state field (`ui.platformView`), so they never drift.
 */
function PlatformToggle({
  value,
  onChange,
  idPrefix,
}: {
  value: 'apple' | 'google';
  onChange: (v: 'apple' | 'google') => void;
  idPrefix: string;
}) {
  return (
    <div className="flex w-full rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden bg-surface-50 dark:bg-surface-800">
      {(['apple', 'google'] as const).map(p => (
        <button
          key={p}
          type="button"
          id={`${idPrefix}-${p}`}
          onClick={() => onChange(p)}
          className={`flex-1 py-2 text-xs font-semibold transition-all duration-200 ${value === p ? 'bg-surface-900 dark:bg-white text-white dark:text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300'}`}
        >
          {p === 'apple' ? 'Apple Wallet' : 'Google Wallet'}
        </button>
      ))}
    </div>
  );
}


/** Wizard form state (step 2: name, internal name, description, locations). */
interface ProgramFormState {
  name: string;
  internal_name: string;
  card_type: string;
  description: string;
  background_color: string;
  text_color: string;
  logo_url: string;
  strip_image_url: string;
  icon_url: string;
  barcode_type: string;
  locations: Array<{ lat: number; lng: number; name: string }>;
}

/** Per-flow draft snapshot persisted for reload recovery (R13). */
interface ProgramDraftState {
  form: ProgramFormState;
  meta: Record<string, unknown>;
  walletDesign: WalletPassStudioState;
  step: number;
}

export default function NewProgramPage() {
  const { t } = useI18n();
  const router = useRouter();
  const STEPS_COUNT = 4;
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [createdProgram, setCreatedProgram] = useState<{ id: string; name: string } | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ProgramFormState>({
    name: '',
    internal_name: '',
    card_type: '',
    description: '',
    background_color: '#1a1a2e',
    text_color: '#ffffff',
    logo_url: '',
    strip_image_url: '',
    icon_url: '',
    barcode_type: 'qr_code',
    locations: [] as Array<{lat: number, lng: number, name: string}>,
  });
  const [meta, setMeta] = useState<Record<string, unknown>>({});
  const [walletDesign, setWalletDesign] = useState<WalletPassStudioState>(createDefaultState());
  const [designerOpen, setDesignerOpen] = useState(false);

  // R13: draft autosave — periodic + beforeunload, like the wallet studio.
  const { hasDraft, recoverDraft, discardDraft, persistDraft } = useDraftRecovery<ProgramDraftState>(DRAFT_KEYS.programNew);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const stateRef = useRef<ProgramDraftState>({ form, meta, walletDesign, step });
  stateRef.current = { form, meta, walletDesign, step };
  /** Newest studio design (set synchronously in handleDesignChange). */
  const latestDesignRef = useRef<WalletPassStudioState>(walletDesign);
  const pristineRef = useRef<string>('');
  useEffect(() => {
    // Snapshot the pristine (initial) state once — only non-pristine states are
    // worth persisting as a recoverable draft.
    pristineRef.current = JSON.stringify(stateRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Config step ↔ studio write-through for the mirrored settings (credit
  // expiry, coupon push): both editing surfaces stay in sync so whichever the
  // user touched last wins and the designer/preview never show stale values.
  useEffect(() => {
    setWalletDesign(design => mergeWizardMetaIntoCardTypeConfig(design, meta));
  }, [meta]);

  /** Studio edits flow back into the wizard metadata mirrors (last-edit-wins). */
  const handleDesignChange = (state: WalletPassStudioState) => {
    // Track the newest design synchronously (before the re-render) so a
    // close in the same tick as a save persists that save, not a stale state.
    latestDesignRef.current = state;
    setWalletDesign(state);
    const mirrors = wizardMetaFromCardTypeConfig(state);
    if (Object.keys(mirrors).length > 0) {
      setMeta(prev => ({ ...prev, ...mirrors }));
    }
  };

  /**
   * Write the design into the crash-restore draft stores — the wizard draft
   * (R13, read back on re-entry) and the studio key. "Guardar" and every
   * designer close path call this: SPA navigation fires no beforeunload, so
   * the 30s autosave alone can leave the draft behind the last edit and a
   * quick exit + re-entry would restore an older design.
   */
  const persistDesignDraft = (design: WalletPassStudioState) => {
    const latest: ProgramDraftState = {
      ...stateRef.current,
      walletDesign: design,
      // Same last-edit-wins mirror merge as handleDesignChange.
      meta: { ...stateRef.current.meta, ...wizardMetaFromCardTypeConfig(design) },
    };
    if (JSON.stringify(latest) === pristineRef.current) return;
    persistSessionState(design);
    persistDraft(latest);
  };

  useEffect(() => {
    const persistIfDirty = () => {
      const latest = stateRef.current;
      const snapshot = JSON.stringify(latest);
      if (snapshot === pristineRef.current) return;
      persistDraft(latest);
    };
    const timer = setInterval(persistIfDirty, 30000);
    window.addEventListener('beforeunload', persistIfDirty);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', persistIfDirty);
    };
  }, [persistDraft]);

  const handleRecoverDraft = () => {
    const recovered = recoverDraft();
    if (recovered) {
      setForm(prev => ({ ...prev, ...recovered.form }));
      setMeta(recovered.meta ?? {});
      if (recovered.walletDesign) setWalletDesign(recovered.walletDesign);
      if (typeof recovered.step === 'number') setStep(recovered.step);
    }
    setDraftDismissed(true);
  };

  const handleDiscardDraft = () => {
    discardDraft();
    setDraftDismissed(true);
  };

  // Derive preview platform from V2 state
  const walletProvider: 'apple' | 'google' = walletDesign.ui.platformView === 'google' ? 'google' : 'apple';
  const setWalletProvider = (v: 'apple' | 'google') => setWalletDesign(w => ({ ...w, ui: { ...w.ui, platformView: v as 'apple' | 'google' | 'both' } }));
  const appleWalletConfig = walletDesign.apple.nfc;

  // True once the user has touched colors/images/fields beyond the factory default.
  const hasCustomDesign = (() => {
    // Compare against the same card type's defaults — each type seeds its own
    // palette, so the stamp factory would misread other types as customized.
    const d = makeDefaultStateFor(walletDesign.cardType);
    return (
      walletDesign.colors.background !== d.colors.background ||
      walletDesign.colors.foreground !== d.colors.foreground ||
      walletDesign.colors.accent !== d.colors.accent ||
      !!walletDesign.images.logo?.url ||
      !!walletDesign.images.strip?.url ||
      !!walletDesign.images.icon?.url ||
      walletDesign.fields.length !== d.fields.length ||
      (walletDesign.backContent.fields?.length ?? 0) !== (d.backContent.fields?.length ?? 0) ||
      (walletDesign.backContent.links?.length ?? 0) !== (d.backContent.links?.length ?? 0) ||
      (walletDesign.backContent.detailImages?.length ?? 0) !== (d.backContent.detailImages?.length ?? 0) ||
      (walletDesign.backContent.termsAndConditions ?? '') !== (d.backContent.termsAndConditions ?? '')
    );
  })();

  const selectedType = CARD_TYPES.find(ct => ct.value === form.card_type);

  const handleTypeSelect = (type: string) => {
    setForm(f => ({ ...f, card_type: type }));
    // R9a: persist form_fields even when the user accepts the wizard defaults —
    // otherwise the enrollment page falls back to fields never configured.
    setMeta({ ...defaultMeta(type), form_fields: buildEnrollFields(t) });
    // Rebuild defaults for the new card type (config + back + pass styles).
    // Mutating only `cardType` left cashback cards with a stamp config.
    const defaults = makeDefaultStateFor(type as CardType);
    defaults.ui.platformView = walletDesign.ui.platformView;
    setWalletDesign(defaults);
  };

  const validateStep = (targetStep: number): boolean => {
    setValidationErrors({});
    try {
      if (targetStep === 0) {
        programWizardStep0Schema.parse({ card_type: form.card_type });
      } else if (targetStep === 2) {
        programWizardStep2Schema.parse(form);
        // Coupon date fields carry their own inline errors (gap §12); block
        // the step while any of them is invalid.
        if (couponDateIssues(meta).length > 0) return false;
      }
      return true;
    } catch (err) {
      const zodErr = err as ZodError;
      const fieldErrors: Record<string, string> = {};
      zodErr.errors.forEach((e) => {
        const path = e.path.join('.');
        fieldErrors[path] = e.message;
      });
      setValidationErrors(fieldErrors);
      return false;
    }
  };

  const canNext = () => {
    if (step === 0) {
      const result = programWizardStep0Schema.safeParse({ card_type: form.card_type });
      return result.success;
    }
    if (step === 1) return true;
    if (step === 2) {
      const result = programWizardStep2Schema.safeParse(form);
      return result.success && couponDateIssues(meta).length === 0;
    }
    return true;
  };

  /** Surface a create/save failure from the API with its validation detail. */
  const showCreateError = (err: unknown) => {
    const axiosErr = err as { response?: { data?: { detail?: unknown; message?: string; error?: string } } };
    const detail = axiosErr?.response?.data?.detail;
    let msg: string;
    if (Array.isArray(detail)) {
      msg = detail.map((d: Record<string, unknown>) => `${(d.loc as string[])?.join('.')}: ${d.msg}`).join('; ');
    } else if (typeof detail === 'string') {
      msg = detail;
    } else {
      msg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error || t('programs.new.toast.createError');
    }
    toast.error(msg);
  };

  const handleSubmit = async () => {
    // Validate required images for wallet passes
    const hasLogo = !!(walletDesign.images.logo?.url && !walletDesign.images.logo.url.startsWith('blob:'));
    if (!hasLogo) {
      toast.error(t('programs.new.toast.logoRequired') || 'Logo image is required for Apple Wallet and Google Wallet. Please upload a logo in the Images tab.');
      return;
    }

    setLoading(true);
    try {
      const { payload } = buildProgramCreatePayload({ form, meta, walletDesign, t });
      const resp = await programsApi.create(payload);
      toast.success(t('programs.new.toast.created'));
      // R13: clear the draft only after a successful submit.
      discardDraft();
      setCreatedProgram({ id: resp.data.id, name: resp.data.name });
    } catch (err: unknown) {
      showCreateError(err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Save the program as an unpublished draft straight from the config step
   * (gap §8: "Draft save should be available from configuration"). Only a card
   * type and a program name are required — the remaining config is finished
   * later from the program detail page, where the draft can also be activated.
   */
  const handleSaveDraft = async () => {
    setValidationErrors({});
    try {
      programDraftSaveSchema.parse(form);
    } catch (err) {
      const zodErr = err as ZodError;
      const fieldErrors: Record<string, string> = {};
      zodErr.errors.forEach((e) => {
        fieldErrors[e.path.join('.')] = e.message;
      });
      setValidationErrors(fieldErrors);
      toast.error(t('programs.new.nav.validationError'));
      return;
    }

    setLoading(true);
    try {
      const { payload, displayName } = buildProgramCreatePayload({ form, meta, walletDesign, t });
      // The API creates programs unpublished — the row lands in the drafts list.
      const resp = await programsApi.create(payload);
      toast.success(t('programs.new.toast.draftSaved', { name: displayName }));
      // R13: clear the local draft only after a successful save.
      discardDraft();
      router.push(`/programs/${resp.data.id}`);
    } catch (err: unknown) {
      showCreateError(err);
    } finally {
      setLoading(false);
    }
  };

  // Success view
  if (createdProgram) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="card p-8 text-center space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-emerald-600 dark:text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-surface-900 dark:text-white">{t('programs.new.created.title')}</h1>
            <p className="text-surface-500 mt-1">{t('programs.new.created.subtitle', { name: createdProgram.name })}</p>
          </div>

          <div className="bg-surface-50 dark:bg-surface-900/50 rounded-xl p-6 border border-surface-200 dark:border-surface-700">
            <h3 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">{t('programs.new.created.qrTitle')}</h3>
            <div className="flex justify-center mb-3">
              <div className="w-48 h-48 rounded-2xl border-2 border-surface-100 p-2 bg-white shadow-lg">
                <QRCodeSVG
                  value={`${typeof window !== 'undefined' ? window.location.origin : ''}/enroll/${createdProgram.id}`}
                  size={176}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#111111"
                />
              </div>
            </div>
            <p className="text-xs text-surface-500 mb-3">
              {t('programs.new.created.qrHint')}
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => {
                  const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/enroll/${createdProgram.id}`;
                  navigator.clipboard.writeText(url);
                  toast.success(t('programs.new.created.copySuccess'));
                }}
                className="btn-secondary text-sm"
              >
                {t('programs.new.created.copyLink')}
              </button>
              <a
                href={getWhatsAppShareUrl(`${t('programs.new.created.whatsappShareText', { name: createdProgram.name })} ${typeof window !== 'undefined' ? window.location.origin : ''}/enroll/${createdProgram.id}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn text-sm bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                {t('programs.new.created.whatsapp')}
              </a>
            </div>
          </div>

          <div className="flex gap-3 justify-center">
            <a href="/programs" className="btn-secondary text-sm">{t('programs.new.created.viewAll')}</a>
            <a href={`/programs/${createdProgram.id}`} className="btn-primary text-sm">{t('programs.new.created.viewProgram')}</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* R13: draft recovery banner */}
      {hasDraft && !draftDismissed && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-200 text-sm">
          <span>{t('drafts.banner')}</span>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRecoverDraft}
              data-testid="draft-recover-btn"
              className="px-3 py-1 rounded-md bg-amber-100 dark:bg-amber-800 hover:bg-amber-200 dark:hover:bg-amber-700 font-medium text-xs"
            >
              {t('drafts.recover')}
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              data-testid="draft-discard-btn"
              className="px-3 py-1 rounded-md hover:bg-amber-100 dark:hover:bg-amber-800 font-medium text-xs"
            >
              {t('drafts.discard')}
            </button>
          </div>
        </div>
      )}

      {/* Header + StepBar */}
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('programs.new.title')}</h1>
            <p className="page-subtitle">{t('programs.new.subtitle')}</p>
          </div>
          <Link href="/programs" className="btn-ghost text-sm" id="back-to-programs">
            {t('programs.new.backToPrograms')}
          </Link>
        </div>

        <StepBar step={step} onStepClick={(s) => { setValidationErrors({}); setStep(s); }} />
      </div>

      {/* Step 0: card type selection */}
      {step === 0 && (
        <div className="max-w-6xl mx-auto space-y-4 animate-fade-in">
          <h2 className="text-lg font-bold text-surface-900 dark:text-white">{t('programs.new.step0.title')}</h2>
          <p className="text-sm text-surface-500">{t('programs.new.step0.hint')}</p>
          <div className="relative flex flex-col lg:flex-row gap-6">
            {/* Left: Type Grid with mini pass previews */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              {CARD_TYPES.map(ct => (
                <button
                  key={ct.value}
                  type="button"
                  onClick={() => handleTypeSelect(ct.value)}
                  className={`text-left p-3 rounded-2xl border-2 transition-all duration-200
                    ${form.card_type === ct.value
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 shadow-glow'
                      : 'border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-900 hover:border-surface-300 dark:hover:border-surface-600 hover:shadow-card'
                    }`}
                  id={`card-type-${ct.value}`}
                >
                  <CardTypeMiniPreview type={ct.value} selected={form.card_type === ct.value} />
                  <div className="mt-2.5 px-0.5">
                    <p className="font-semibold text-surface-900 dark:text-white text-sm">{t(CARD_TYPE_LABEL_KEYS[ct.value]?.labelKey ?? '')}</p>
                    <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5 leading-snug">{t(CARD_TYPE_LABEL_KEYS[ct.value]?.descKey ?? '')}</p>
                  </div>
                </button>
              ))}
            </div>
            {/* Right (lg+) / Below (sm): Preview Panel — always visible */}
            <div className="flex flex-col items-center justify-start w-full lg:w-[300px] flex-shrink-0 lg:sticky lg:top-8 lg:self-start gap-3" id="preview-panel">
              {/* Platform toggle (wizard preview) */}
              <PlatformToggle value={walletProvider} onChange={setWalletProvider} idPrefix="wizard-preview" />
              {/* Card preview — always visible */}
              <div className="bg-gradient-to-b from-surface-100 to-surface-200 dark:from-surface-800 dark:to-surface-900 rounded-2xl p-4 shadow-inner w-full flex justify-center">
                <WalletPreviewContent type={form.card_type || 'stamp'} walletDesign={toPreviewDesign(walletDesign)} />
              </div>
              <p className="text-[10px] text-surface-400 text-center">{t(CARD_TYPE_LABEL_KEYS[form.card_type]?.labelKey ?? '')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: type-specific config — two-column with live preview */}
      {step === 1 && (
        <div className="max-w-6xl mx-auto animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            {/* Left: Config form */}
            <div className="space-y-5">
              {/* Card type hero banner */}
              <div className="card p-5 flex items-center gap-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-100 dark:border-blue-900/30">
                <div className="w-12 h-12 rounded-xl bg-white dark:bg-neutral-800 flex items-center justify-center shadow-sm">
                  <CardTypeIcon icon={selectedType?.icon || 'stamp'} className="w-7 h-7 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-surface-900 dark:text-white">{t('programs.new.step1.title', { type: t(CARD_TYPE_LABEL_KEYS[form.card_type]?.labelKey ?? '') })}</h2>
                  <p className="text-xs text-surface-500">{t(CARD_TYPE_LABEL_KEYS[form.card_type]?.descKey ?? '')}</p>
                </div>
              </div>

              {/* Card type config */}
              <div className="card p-6 space-y-4">
                <h3 className="text-sm font-bold text-surface-900 dark:text-white flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
                  {t('programs.new.step1.configTitle', { defaultValue: 'Card Rules' })}
                </h3>
                <TypeConfig type={form.card_type} meta={meta} setMeta={setMeta} />
              </div>

              {/* Form Builder */}
              <div className="card p-6 space-y-4">
                <FormBuilder
                  fields={(meta.form_fields as FormField[]) || []}
                  onChange={(fields) => setMeta(m => ({ ...m, form_fields: fields }))}
                />
              </div>
            </div>

            {/* Right: Live preview (sticky) — same toggle control as step 0 */}
            <div className="hidden lg:block sticky top-8 self-start">
              <div className="card p-4 space-y-3">
                <h3 className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider text-center">{t('programs.new.step1.livePreview', { defaultValue: 'Live Preview' })}</h3>
                <PlatformToggle value={walletProvider} onChange={setWalletProvider} idPrefix="wizard-step1" />
                <div className="bg-gradient-to-b from-surface-100 to-surface-200 dark:from-surface-800 dark:to-surface-900 rounded-xl p-4 flex justify-center">
                  <WalletPreviewContent type={form.card_type || 'stamp'} walletDesign={toPreviewDesign(walletDesign)} />
                </div>
                <div className="flex justify-center">
                  <span className="text-[10px] text-surface-400">{t(CARD_TYPE_LABEL_KEYS[form.card_type]?.labelKey ?? '')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: design, templates, logo upload, and preview */}
      {step === 2 && (
        <div className="space-y-4 animate-fade-in">
          {/* Collapsible: Name + Description + Locations */}
          <details className="max-w-6xl mx-auto card overflow-hidden" open>
            <summary className="flex items-center gap-2 px-5 py-3 cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-800/50 transition-colors select-none">
              <svg className="w-4 h-4 text-surface-400 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              <h2 className="text-sm font-bold text-surface-900 dark:text-white">{t('programs.new.step2.nameDescTitle')}</h2>
              {form.name && <span className="text-xs text-surface-400 truncate ml-2">— {form.name}</span>}
            </summary>
            <div className="px-5 pb-5 space-y-4 border-t border-surface-100 dark:border-surface-800 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="program-name">{t('programs.new.step2.nameLabel')}</label>
                  <input
                    id="program-name"
                    type="text"
                    required
                    maxLength={200}
                    className={`input ${validationErrors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                    placeholder={t('programs.new.step2.namePlaceholder')}
                    value={form.name}
                    onChange={e => {
                      setValidationErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                      setForm(f => ({ ...f, name: e.target.value }));
                    }}
                    aria-invalid={!!validationErrors.name}
                  />
                  {validationErrors.name && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{validationErrors.name}</p>}
                </div>
                <div>
                  <label className="label" htmlFor="program-internal-name">{t('programs.new.step2.internalNameLabel')}</label>
                  <input
                    id="program-internal-name"
                    type="text"
                    maxLength={100}
                    className={`input ${validationErrors.internal_name ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                    placeholder={t('programs.new.step2.internalNamePlaceholder')}
                    value={form.internal_name || ''}
                    onChange={e => {
                      setValidationErrors(prev => { const n = { ...prev }; delete n.internal_name; return n; });
                      setForm(f => ({ ...f, internal_name: e.target.value }));
                    }}
                    aria-invalid={!!validationErrors.internal_name}
                    aria-describedby="program-internal-name-hint"
                  />
                  <p id="program-internal-name-hint" className="text-[10px] text-surface-400 mt-1">{t('programs.new.step2.internalNameHint')}</p>
                  {validationErrors.internal_name && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{validationErrors.internal_name}</p>}
                </div>
                <div className="md:col-span-2">
                  <label className="label" htmlFor="program-desc">{t('programs.new.step2.descLabel')}</label>
                  <input
                    id="program-desc"
                    type="text"
                    className={`input ${validationErrors.description ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                    maxLength={1000}
                    placeholder={t('programs.new.step2.descPlaceholder')}
                    value={form.description}
                    onChange={e => {
                      setValidationErrors(prev => { const n = { ...prev }; delete n.description; return n; });
                      setForm(f => ({ ...f, description: e.target.value }));
                    }}
                    aria-invalid={!!validationErrors.description}
                  />
                  {validationErrors.description && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{validationErrors.description}</p>}
                </div>
              </div>

              {/* Locations inline */}
              <div className="border-t border-surface-100 dark:border-surface-800 pt-4">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h3 className="text-xs font-bold text-surface-700 dark:text-surface-300">{t('programs.new.step2.locationsTitle')}</h3>
                    <p className="text-[10px] text-surface-400">{t('programs.new.step2.locationsHint')}</p>
                  </div>
                  <button type="button" onClick={() => setForm(f => ({...f, locations: [...f.locations, {lat: 0, lng: 0, name: ''}]}))} className="btn-secondary text-xs px-2.5 py-1">
                    + {t('programs.new.step2.addLocation')}
                  </button>
                </div>
                {/* Plan-limit awareness (STP-03): these rows annotate where the
                    card is valid, not managed sites, so they are not gated by
                    the plan; the notice still routes merchants who need more
                    locations to the plan upgrade. */}
                <LocationPlanNotice />
                {form.locations.map((loc, i) => (
                  <div key={i} className="flex gap-2 items-center mb-2 bg-surface-50 dark:bg-surface-800/50 p-2 rounded-lg border border-surface-200 dark:border-surface-700">
                    <input type="text" className="input flex-1 text-sm py-1" placeholder={t('programs.new.step2.locationNamePlaceholder')} value={loc.name} onChange={e => {
                      const newLocs = [...form.locations]; newLocs[i]!.name = e.target.value; setForm({...form, locations: newLocs});
                    }} />
                    <NumberInput min={-90} max={90} className="input w-24 text-sm py-1" placeholder={t('programs.new.step2.locationLatPlaceholder')} value={loc.lat ?? null} onValueChange={v => {
                      const newLocs = [...form.locations]; newLocs[i]!.lat = v ?? 0; setForm({...form, locations: newLocs});
                    }} />
                    <NumberInput min={-180} max={180} className="input w-24 text-sm py-1" placeholder={t('programs.new.step2.locationLngPlaceholder')} value={loc.lng ?? null} onValueChange={v => {
                      const newLocs = [...form.locations]; newLocs[i]!.lng = v ?? 0; setForm({...form, locations: newLocs});
                    }} />
                    <button type="button" className="text-red-400 hover:text-red-600 px-1" title={t('programs.new.step2.deleteLocation')} onClick={() => {
                      const newLocs = [...form.locations]; newLocs.splice(i, 1); setForm({...form, locations: newLocs});
                    }}>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </details>

          {/* Wallet Designer entry — the designer itself is full-screen (reuses WalletStudio as-is). */}
          <div className="max-w-6xl mx-auto">
            <div className="card p-0 overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-0">
                {/* Live card preview */}
                <div className="bg-gradient-to-b from-surface-100 to-surface-200 dark:from-surface-800 dark:to-surface-900 p-6 flex flex-col items-center justify-center gap-3 border-b lg:border-b-0 lg:border-r border-surface-200 dark:border-surface-700">
                  <WalletPreviewContent type={form.card_type || 'stamp'} walletDesign={toPreviewDesign(walletDesign)} />
                  <PlatformToggle value={walletProvider} onChange={setWalletProvider} idPrefix="wizard-step2" />
                </div>

                {/* Summary + CTA */}
                <div className="p-6 flex flex-col gap-4 justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-surface-900 dark:text-white">{t('wallet.studio.summary.title')}</h2>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${hasCustomDesign ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-surface-100 text-surface-500 dark:bg-surface-800 dark:text-surface-400'}`}>
                        {hasCustomDesign ? t('wallet.studio.summary.customized') : t('wallet.studio.summary.empty')}
                      </span>
                    </div>
                    <p className="text-sm text-surface-500 leading-relaxed">{t('wallet.studio.summary.description')}</p>
                    <p className="text-xs text-surface-400">
                      {t('wallet.studio.summary.platform')}: {walletProvider === 'apple' ? 'Apple Wallet' : 'Google Wallet'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDesignerOpen(true)}
                      className="btn-primary text-sm flex items-center gap-2"
                      id="open-wallet-designer"
                      data-testid="open-wallet-designer"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M3 9h18" />
                        <path d="M9 21V9" />
                      </svg>
                      {hasCustomDesign ? t('wallet.studio.summary.edit') : t('wallet.studio.summary.open')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-screen designer: existing WalletStudio, reused unchanged. */}
      <WalletDesignerOverlay
        open={designerOpen}
        onClose={() => {
          // Back / Esc / Close (also trailing Listo/Close clicks): write the
          // newest design to the crash-restore draft too — exit + re-entry
          // must restore the latest edits.
          persistDesignDraft(latestDesignRef.current);
          setDesignerOpen(false);
        }}
        onChange={handleDesignChange}
        onSave={(state) => {
          // Guardar: persist live design, designer stays open.
          handleDesignChange(state);
          persistDesignDraft(latestDesignRef.current);
        }}
        onSaveAndClose={(state) => {
          // Listo: persist then close.
          handleDesignChange(state);
          persistDesignDraft(latestDesignRef.current);
          setDesignerOpen(false);
        }}
        initialState={walletDesign}
        externalName={form.name}
        externalDescription={form.description}
        contextLabel={t('programs.new.step2.nameDescTitle')}
      />

      {/* Step 3: review */}
      {step === 3 && (
        <div className="max-w-6xl mx-auto animate-fade-in">
          <ProgramReviewStep
            form={form}
            meta={meta}
            selectedType={selectedType}
            walletProvider={walletProvider}
            setWalletProvider={setWalletProvider}
            appleWalletConfig={appleWalletConfig}
            walletDesign={walletDesign}
          />
        </div>
      )}

      {/* Sticky bottom navigation */}
      <div className="sticky bottom-0 z-30 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-lg border-t border-surface-200 dark:border-surface-700 -mx-6 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setValidationErrors({});
              setStep(s => Math.max(0, s - 1));
            }}
            className={`btn-secondary flex items-center gap-2 ${step === 0 ? 'invisible' : ''}`}
            id="wizard-prev"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            {t('programs.new.nav.prev')}
          </button>

          {/* Step indicator */}
          <span className="text-xs text-surface-400 hidden sm:block">
            {step + 1} / {STEPS_COUNT}
          </span>

          <div className="flex items-center gap-3">
            {/* Gap §8: draft save must be available from the config step. */}
            {step === 2 && (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="btn-secondary flex items-center gap-2"
                disabled={loading}
                id="save-program-draft"
                data-testid="save-draft-btn"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
                {t('programs.new.nav.saveDraft')}
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (!validateStep(step)) {
                    toast.error(t('programs.new.nav.validationError'));
                    return;
                  }
                  setStep(s => s + 1);
                }}
                className="btn-primary flex items-center gap-2"
                disabled={!canNext()}
                id="wizard-next"
              >
                {t('programs.new.nav.next')}
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                className="btn-primary flex items-center gap-2"
                disabled={loading || !form.name}
                id="submit-program"
              >
                {loading ? <span className="spinner w-4 h-4" /> : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    {t('programs.new.nav.create')}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
