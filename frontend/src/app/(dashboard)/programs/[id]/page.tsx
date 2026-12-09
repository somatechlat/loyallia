'use client';
import { useState, useEffect, useCallback } from 'react';
import { programsApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useSearchParams } from 'next/navigation';
import { UserRole } from '@/types';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { getWhatsAppShareUrl } from '@/lib/constants';
import { stripLocalMinioUrl } from '@/lib/url-utils';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { WalletStudio } from '@/components/wallet/studio/WalletStudio';
import type { CardType, WalletPassStudioState } from '@/components/wallet/types/unified-state';
import { createDefaultState, makeDefaultStateFor } from '@/hooks/useWalletStudio';
import {
  parseWalletDesignFromMetadata,
  buildWalletDesignMetadata,
} from '@/components/wallet/serialization';
import WalletCardPreview from '@/components/programs/WalletCardPreview';
import ProgramMembersModal from '@/components/programs/ProgramMembersModal';
import ProgramTransactionsModal from '@/components/programs/ProgramTransactionsModal';

function useCardTypeLabels(t: (key: string) => string): Record<string, string> {
  return {
    stamp: t('programs.cardTypes.stamp'), points: t('programs.cardTypes.points'), visits: t('programs.cardTypes.visits'), cashback: t('programs.cardTypes.cashback'),
    coupon: t('programs.cardTypes.coupon'), affiliate: t('programs.cardTypes.affiliate'), discount: t('programs.cardTypes.discount'),
    gift_certificate: t('programs.cardTypes.gift_certificate'), vip_membership: t('programs.cardTypes.vip_membership'), corporate_discount: t('programs.cardTypes.corporate_discount'),
    referral_pass: t('programs.cardTypes.referral_pass'), multipass: t('programs.cardTypes.multipass'),
  };
}

interface ProgramData {
  id: string;
  name: string;
  description: string;
  internal_name: string;
  card_type: string;
  background_color: string;
  text_color: string;
  logo_url: string;
  strip_image_url: string;
  icon_url: string;
  barcode_type: string;
  metadata: Record<string, unknown>;
  is_active: boolean;
  is_published: boolean;
}

interface ProgramStats {
  active_passes?: number;
  active_members?: number;
  transactions?: number;
  total_rewards_redeemed?: number;
  engagement_rate?: number;
  enrollments?: number;
}

export default function ProgramDetailsPage({ params }: { params: { id: string } }) {
  const { t } = useI18n();
  const [appUrl, setAppUrl] = useState('');
  useEffect(() => {
    if (typeof window !== 'undefined') setAppUrl(window.location.origin);
  }, []);
  const resolvedAppUrl = appUrl || process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '');

  const id = params.id;
  const { user } = useAuth();
  const isOwner = user?.role === UserRole.OWNER;
  const CARD_TYPE_LABELS = useCardTypeLabels(t);

  const [program, setProgram] = useState<ProgramData | null>(null);
  const [stats, setStats] = useState<ProgramStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<ProgramData>>({});
  const [editSaving, setEditSaving] = useState(false);

  const [walletDesign, setWalletDesign] = useState<WalletPassStudioState>(createDefaultState());

  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteMemberCount, setDeleteMemberCount] = useState<{count: number; active_count: number} | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [previewWalletDesign, setPreviewWalletDesign] = useState<WalletPassStudioState>(createDefaultState());
  const [previewPlatform, setPreviewPlatform] = useState<'apple' | 'google'>('apple');

  const startEdit = () => {
    if (!program) return;
    setEditForm({
      name: program.name,
      description: program.description,
      internal_name: program.internal_name,
      background_color: program.background_color,
      text_color: program.text_color,
      logo_url: stripLocalMinioUrl(program.logo_url),
      strip_image_url: stripLocalMinioUrl(program.strip_image_url),
      icon_url: stripLocalMinioUrl(program.icon_url),
    });
    try {
      const parsed = parseWalletDesignFromMetadata(program.metadata);
      const cardType = (program.card_type as CardType) || 'stamp';
      setWalletDesign({ ...makeDefaultStateFor(cardType), ...parsed });
      setIsEditing(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditForm({});
    setWalletDesign(makeDefaultStateFor((program?.card_type as CardType) || 'stamp'));
  };

  /** Map designer images to legacy program fields for backward compat. */
  const mapLegacyImages = (state: WalletPassStudioState) => {
    const clean = (url: string) => url.startsWith('blob:') || url.startsWith('data:') ? '' : url;
    const isApple = state.ui.platformView !== 'google';
    return {
      logo_url: clean(isApple ? (state.images.logo?.url ?? '') : (state.images.logo?.url ?? '')),
      strip_image_url: clean(isApple ? (state.images.strip?.url ?? '') : (state.images.heroImage?.url ?? '')),
      icon_url: clean(isApple ? (state.images.icon?.url ?? '') : (state.images.logo?.url ?? '')),
    };
  };

  /**
   * Persist the wallet design to the server (studio "Guardar") and keep the
   * in-memory program metadata fresh so a later page save cannot roll the
   * design back. Errors propagate to the studio, which keeps the crash draft
   * and reports them — the design is never silently lost.
   */
  const persistWalletDesign = async (state: WalletPassStudioState) => {
    if (!program) return;
    const walletMeta = buildWalletDesignMetadata(state);
    await programsApi.update(program.id, {
      ...mapLegacyImages(state),
      metadata: { ...program.metadata, ...walletMeta },
    });
    setProgram(prev => (prev ? { ...prev, metadata: { ...prev.metadata, ...walletMeta } } : prev));
  };

  const saveEdit = async () => {
    if (!program) return;

    // Validate required images for wallet passes
    const hasLogo = !!(walletDesign.images.logo?.url && !walletDesign.images.logo.url.startsWith('blob:'));
    if (!hasLogo) {
      toast.error(t('programs.new.toast.logoRequired') || 'Logo image is required for Apple Wallet and Google Wallet. Please upload a logo in the Images tab.');
      return;
    }

    setEditSaving(true);
    try {
      const walletMeta = buildWalletDesignMetadata(walletDesign);
      await programsApi.update(program.id, {
        ...editForm,
        ...mapLegacyImages(walletDesign),
        metadata: { ...program.metadata, ...walletMeta },
      });
      toast.success(t('programs.updated'));
      setIsEditing(false);
      loadProgram();
      setShowQrModal(true);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: unknown; message?: string; error?: string } } };
      const detail = axiosErr?.response?.data?.detail;
      let msg: string;
      if (Array.isArray(detail)) {
        // Pydantic validation error array
        msg = detail.map((d: Record<string, unknown>) => `${(d.loc as string[])?.join('.')}: ${d.msg}`).join('; ');
      } else if (typeof detail === 'string') {
        msg = detail;
      } else {
        msg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error || t('programs.updateError');
      }
      toast.error(msg);
    } finally {
      setEditSaving(false);
    }
  };

  const loadProgram = () => {
    programsApi.get(id)
      .then(({ data: prog }) => {
        prog.logo_url = stripLocalMinioUrl(prog.logo_url);
        prog.strip_image_url = stripLocalMinioUrl(prog.strip_image_url);
        prog.icon_url = stripLocalMinioUrl(prog.icon_url);
        setProgram(prog);
        try {
          const parsed = parseWalletDesignFromMetadata(prog.metadata);
          const previewState = {
            ...makeDefaultStateFor((prog.card_type as CardType) || 'stamp'),
            ...parsed,
          };
          setPreviewWalletDesign(previewState);
          setPreviewPlatform(previewState.ui.platformView === 'google' ? 'google' : 'apple');
        } catch (err) {
          toast.error(err instanceof Error ? err.message : String(err));
        }
        programsApi.stats(id)
          .then(({ data }) => setStats(data))
          .catch(() => {});
      })
      .catch(() => toast.error(t('programs.loadError')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadProgram(); }, [id]);

  const searchParams = useSearchParams();
  const autoEdit = searchParams.get('tab') === 'edit';
  useEffect(() => {
    if (autoEdit && program && !isEditing) startEdit();
  }, [autoEdit, program]);

  const handlePublish = useCallback(async () => {
    if (!program) return;
    try {
      await programsApi.publish(program.id);
      toast.success(t('programs.published'));
      loadProgram();
      setShowQrModal(true);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: unknown; message?: string; error?: string } } };
      const detail = axiosErr?.response?.data?.detail;
      let msg: string;
      if (Array.isArray(detail)) {
        msg = detail.map((d: Record<string, unknown>) => `${(d.loc as string[])?.join('.')}: ${d.msg}`).join('; ');
      } else if (typeof detail === 'string') {
        msg = detail;
      } else {
        msg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error || t('programs.publishError');
      }
      toast.error(msg);
    }
  }, [program, t]);

  const handleSuspend = async () => {
    if (!program) return;
    setProcessing(true);
    try {
      await programsApi.suspend(program.id);
      toast.success(program.is_active ? t('programs.suspended') : t('programs.reactivated'));
      setShowSuspendModal(false);
      loadProgram();
    } catch {
      toast.error(t('programs.suspendError'));
    } finally {
      setProcessing(false);
    }
  };

  const openDeleteModal = async () => {
    if (!program) return;
    try {
      const { data } = await programsApi.memberCount(program.id);
      setDeleteMemberCount(data);
    } catch {
      setDeleteMemberCount({ count: 0, active_count: 0 });
    }
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!program) return;
    setProcessing(true);
    try {
      await programsApi.delete(program.id);
      toast.success(t('programs.deleted'));
      setShowDeleteModal(false);
      window.location.href = '/programs';
    } catch {
      toast.error(t('programs.deleteError'));
      setProcessing(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-surface-500 animate-pulse">{t('programs.loading')}</div>;
  if (!program) return <div className="p-8 text-center text-red-500">{t('programs.notFound')}</div>;

  const selectedType = { value: program.card_type, label: CARD_TYPE_LABELS[program.card_type], icon: program.card_type, desc: '' };

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <a href="/programs" className="inline-flex items-center gap-1.5 text-sm text-surface-500 hover:text-brand-600 transition-colors">
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
        {t('programs.backToPrograms')}
      </a>

      <div className="page-header flex justify-between items-center">
        <div>
          <span className="badge-purple mb-2 inline-block uppercase text-xs tracking-wider">{CARD_TYPE_LABELS[program.card_type]}</span>
          <h1 className="page-title">{program.name}</h1>
          <p className="text-surface-500 text-sm mt-1">{program.description}</p>
        </div>
        {isOwner && !isEditing && (
          <div className="flex items-center gap-2">
            {!program.is_published && (
              <button
                onClick={handlePublish}
                className="btn-primary text-sm flex items-center gap-2"
                id="publish-program-btn"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>
                {t('programs.publish')}
              </button>
            )}
            <button onClick={startEdit} className="btn-secondary text-sm flex items-center gap-2" id="edit-program-btn">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              {t('common.edit')}
            </button>
            <button
              onClick={() => setShowSuspendModal(true)}
              className={`btn-secondary text-sm flex items-center gap-2 ${program.is_active ? 'text-amber-600 border-amber-200 hover:bg-amber-50' : 'text-emerald-600 border-emerald-200 hover:bg-emerald-50'}`}
              id="suspend-program-btn"
            >
              {program.is_active ? t('programs.suspend') : t('programs.activate')}
            </button>
            <button
              onClick={openDeleteModal}
              className="btn-secondary text-sm flex items-center gap-2 text-red-600 border-red-200 hover:bg-red-50"
              id="delete-program-btn"
            >
              {t('common.delete')}
            </button>
          </div>
        )}
        {isOwner && isEditing && (
          <div className="flex items-center gap-2">
            <button onClick={cancelEdit} className="btn-secondary text-sm">{t('common.cancel')}</button>
            <button onClick={saveEdit} disabled={editSaving} className="btn-primary text-sm">
              {editSaving ? <span className="spinner w-4 h-4" /> : t('programs.saveChanges')}
            </button>
          </div>
        )}
      </div>

      {/* Draft banner */}
      {!program.is_published && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-amber-600 dark:text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span className="text-sm font-medium text-amber-800 dark:text-amber-200">{t('programs.draftBanner')}</span>
          </div>
          {isOwner && !isEditing && (
            <button
              onClick={handlePublish}
              className="btn-primary text-sm"
            >
              {t('programs.publishNow')}
            </button>
          )}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <button
          onClick={() => setShowMembersModal(true)}
          className="card p-6 bg-surface-50 border-t-4 border-indigo-500 text-left hover:shadow-lg hover:border-indigo-600 transition-all cursor-pointer group"
        >
          <h3 className="text-sm font-semibold text-surface-500 uppercase group-hover:text-indigo-600 transition-colors">{t('programs.activeMembers')}</h3>
          <p className="text-3xl font-bold mt-2">{stats?.active_passes ?? stats?.active_members ?? 0}</p>
          <p className="text-xs text-surface-400 mt-1">{t('programs.clickDetails')}</p>
        </button>
        <button
          onClick={() => setShowTransactionsModal(true)}
          className="card p-6 bg-surface-50 border-t-4 border-emerald-500 text-left hover:shadow-lg hover:border-emerald-600 transition-all cursor-pointer group"
        >
          <h3 className="text-sm font-semibold text-surface-500 uppercase group-hover:text-emerald-600 transition-colors">{t('programs.rewardsRedeemed')}</h3>
          <p className="text-3xl font-bold mt-2">{stats?.transactions ?? stats?.total_rewards_redeemed ?? 0}</p>
          <p className="text-xs text-surface-400 mt-1">{t('programs.clickHistory')}</p>
        </button>
        <div className="card p-6 bg-surface-50 border-t-4 border-rose-500">
          <h3 className="text-sm font-semibold text-surface-500 uppercase">{t('programs.engagementRate')}</h3>
          <p className="text-3xl font-bold mt-2">{stats?.engagement_rate ?? stats?.enrollments ?? 0}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        {/* Card Preview - Pixel Perfect Wallet Design with Apple/Google Toggle */}
        <div className="card p-8 text-center bg-surface-50 border-2 border-dashed border-surface-200 dark:border-surface-700">
          <WalletCardPreview
            form={{
              name: program.name,
              description: program.description,
              card_type: program.card_type,
              background_color: program.background_color,
              text_color: program.text_color,
              strip_image_url: program.strip_image_url,
            }}
            selectedType={selectedType}
            logoPreview={program.logo_url}
            stripPreview={program.strip_image_url}
            barcodeType={program.barcode_type}
            walletPlatform={previewPlatform}
            onWalletPlatformChange={setPreviewPlatform}
            walletDesign={previewWalletDesign}
            cardTypeConfig={previewWalletDesign.cardTypeConfig}
          />
        </div>

        {/* Enrollment QR Code — Premium Styled */}
        <div className="card p-8 text-center">
          <h3 className="text-base font-semibold text-surface-900 dark:text-white mb-2">{t('programs.enrollmentQr')}</h3>
          <p className="text-sm text-surface-500 mb-4">
            {t('programs.qrDescription')}
          </p>
          <div className="flex justify-center mb-4">
            <div
              className="w-48 h-48 rounded-2xl border-2 border-surface-100 p-2 bg-[#ffffff] shadow-lg"
              id="enrollment-qr-img"
            >
              <QRCodeSVG
                value={`${resolvedAppUrl}/enroll/${id}`}
                size={176}
                level="M"
                bgColor="#ffffff"
                fgColor="#111111"
              />
            </div>
          </div>
          <div className="space-y-2">
            <button
              onClick={() => {
                const url = `${resolvedAppUrl}/enroll/${id}`;
                navigator.clipboard.writeText(url);
                toast.success(t('programs.linkCopied'));
              }}
              className="btn-primary w-full justify-center text-sm"
              id="copy-enroll-link"
            >
              <svg className="w-4 h-4 inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg> {t('programs.copyLink')}
            </button>
            <a
              href={getWhatsAppShareUrl(`${t('programs.whatsappShareText')} ${resolvedAppUrl}/enroll/${id}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn w-full justify-center text-sm bg-emerald-500 hover:bg-emerald-600 text-white"
              id="share-whatsapp"
            >
              {t('programs.shareWhatsApp')}
            </a>
          </div>
        </div>
      </div>

      {/* Inline Edit Section */}
      {isEditing && program && (
        <div className="space-y-6">
          {/* Basic fields */}
          <div className="card p-6 space-y-4 animate-fade-in">
            <h2 className="text-base font-bold text-surface-900 dark:text-white">{t('programs.editBasicConfig')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label text-xs">{t('programs.programName')}</label>
                <input
                  className="input"
                  value={editForm.name || ''}
                  onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="label text-xs">{t('programs.internalName')}</label>
                <input
                  className="input"
                  maxLength={100}
                  value={editForm.internal_name || ''}
                  onChange={e => setEditForm(f => ({ ...f, internal_name: e.target.value }))}
                  aria-describedby="edit-internal-name-hint"
                />
                <p id="edit-internal-name-hint" className="text-[10px] text-surface-400 mt-1">{t('programs.internalNameHint')}</p>
              </div>
              <div>
                <label className="label text-xs">{t('programs.description')}</label>
                <input
                  className="input"
                  value={editForm.description || ''}
                  onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div>
                <label className="label text-xs">{t('programs.backgroundColor')}</label>
                <div className="flex items-center gap-2">
                  <input type="color" className="w-10 h-8 rounded cursor-pointer"
                    value={editForm.background_color || '#1a1a2e'}
                    onChange={e => setEditForm(f => ({ ...f, background_color: e.target.value }))}
                  />
                  <span className="text-xs font-mono">{editForm.background_color}</span>
                </div>
              </div>
              <div>
                <label className="label text-xs">{t('programs.textColor')}</label>
                <div className="flex items-center gap-2">
                  <input type="color" className="w-10 h-8 rounded cursor-pointer"
                    value={editForm.text_color || '#ffffff'}
                    onChange={e => setEditForm(f => ({ ...f, text_color: e.target.value }))}
                  />
                  <span className="text-xs font-mono">{editForm.text_color}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
            <div className="space-y-6">
              <WalletStudio
                initialState={walletDesign}
                externalName={editForm.name}
                externalDescription={editForm.description}
                onChange={(state) => setWalletDesign(state)}
                onSave={async (state) => {
                  // Studio "Guardar": persist to the server, designer stays open.
                  setWalletDesign(state);
                  await persistWalletDesign(state);
                }}
              />
            </div>
            <div className="sticky top-24 self-start bg-gradient-to-b from-surface-100 to-surface-200 dark:from-surface-800 dark:to-surface-900 rounded-2xl p-6 shadow-inner">
              <WalletCardPreview
                form={{
                  name: editForm.name || program.name,
                  description: editForm.description || program.description,
                  card_type: program.card_type,
                  background_color: editForm.background_color || program.background_color,
                  text_color: editForm.text_color || program.text_color,
                  strip_image_url: editForm.strip_image_url || program.strip_image_url,
                }}
                selectedType={selectedType}
                barcodeType={program.barcode_type}
                walletPlatform={walletDesign.ui.platformView === 'google' ? 'google' : 'apple'}
                onWalletPlatformChange={(v) => setWalletDesign(w => ({ ...w, ui: { ...w.ui, platformView: v as 'apple' | 'google' | 'both' } }))}
                walletDesign={walletDesign}
              />
            </div>
          </div>
        </div>
      )}

      {/* Suspend Confirm Modal */}
      {showSuspendModal && program && (
        <ConfirmModal
          title={program.is_active ? t('programs.suspendTitle') : t('programs.reactivateTitle')}
          message={
            program.is_active
              ? t('programs.suspendConfirm', { name: program.name })
              : t('programs.reactivateConfirm', { name: program.name })
          }
          confirmLabel={program.is_active ? t('programs.suspendLabel') : t('programs.reactivateLabel')}
          variant={program.is_active ? 'warning' : 'default'}
          onConfirm={handleSuspend}
          onCancel={() => setShowSuspendModal(false)}
          loading={processing}
        />
      )}

      {/* Delete Confirm Modal */}
      {showDeleteModal && program && (
        <ConfirmModal
          title={t('programs.deleteTitle')}
          message={
            deleteMemberCount && deleteMemberCount.count > 0
              ? t('programs.deleteConfirmWithMembers', { name: program.name, activeCount: deleteMemberCount.active_count, totalCount: deleteMemberCount.count })
              : t('programs.deleteConfirm', { name: program.name })
          }
          confirmLabel={t('common.delete')}
          variant="danger"
          onConfirm={handleDelete}
          onCancel={() => { setShowDeleteModal(false); setDeleteMemberCount(null); }}
          loading={processing}
        />
      )}

      {/* Members Modal */}
      {showMembersModal && program && (
        <ProgramMembersModal
          programId={program.id}
          cardType={program.card_type}
          onClose={() => setShowMembersModal(false)}
        />
      )}

      {/* Transactions Modal */}
      {showTransactionsModal && program && (
        <ProgramTransactionsModal
          programId={program.id}
          onClose={() => setShowTransactionsModal(false)}
        />
      )}

      {/* Enrollment QR Modal — shown after save/publish for phone testing */}
      {showQrModal && program && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowQrModal(false)}>
          <div className="bg-white dark:bg-surface-900 rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 animate-fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-surface-900 dark:text-white">{t('programs.readyToTest')}</h3>
              <button onClick={() => setShowQrModal(false)} className="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <p className="text-sm text-surface-500 dark:text-surface-400">
              {t('programs.scanQr')}
            </p>
            <div className="flex justify-center">
              <div className="w-56 h-56 rounded-2xl border-2 border-surface-100 p-2 bg-white shadow-lg">
                <QRCodeSVG
                  value={`${resolvedAppUrl}/enroll/${id}`}
                  size={208}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#111111"
                />
              </div>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => {
                  const url = `${resolvedAppUrl}/enroll/${id}`;
                  navigator.clipboard.writeText(url);
                  toast.success(t('programs.linkCopied'));
                }}
                className="btn-primary w-full justify-center text-sm"
              >
                <svg className="w-4 h-4 inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                {t('programs.copyLink')}
              </button>
              <a
                href={getWhatsAppShareUrl(`${t('programs.whatsappShareText')} ${resolvedAppUrl}/enroll/${id}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn w-full justify-center text-sm bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                {t('programs.shareWhatsApp')}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
