/**
 * The studio's preview design can never drift from the shared builder.
 *
 * `buildWalletDesign` (StudioCanvas) delegates to `buildWalletDesignFromState`
 * — the builder behind the review step and the template modal — and only adds
 * the advanced / back-content blocks the studio alone edits. Before the
 * delegation the studio rebuilt the design locally and the Google face
 * silently lost its header pill while the header field leaked into the info
 * rows (Apple showed the pill correctly — the two surfaces disagreed).
 */
import { describe, it, expect } from 'vitest';

import { buildWalletDesign } from '@/components/wallet/studio/StudioCanvas';
import { buildWalletDesignFromState } from '@/components/wallet/preview-design-builder';
import { mapFieldsToHeaderBadge } from '@/components/wallet/utils/field-mappers';
import { makeField } from '@/components/wallet/templates/palette-utils';
import { makeDefaultStateFor } from '@/hooks/useWalletStudio';

describe('studio design = shared design + studio-only blocks', () => {
  it('carries the Google header pill exactly like the shared builder', () => {
    const state = makeDefaultStateFor('gift_certificate');
    state.fields = [
      makeField({ id: 'h1', label: 'DE', value: 'Con cariño', fieldGroup: 'header', order: 1 }),
      makeField({ id: 'g1', label: 'VALOR', value: '75 €', fieldGroup: 'primary', order: 2 }),
    ];
    const studio = buildWalletDesign(state);
    const shared = buildWalletDesignFromState(state);

    expect(mapFieldsToHeaderBadge(state.fields, 'google')?.value).toBe('Con cariño');
    expect(studio.googleHeaderBadge).toEqual(shared.googleHeaderBadge);
    expect(studio.googleHeaderBadge?.value).toBe('Con cariño');
    // Shared keys come from the shared builder — spot-check hero, rows, config.
    expect(studio.googlePrimaryField).toEqual(shared.googlePrimaryField);
    expect(studio.googleRows).toEqual(shared.googleRows);
    expect(studio.cardTypeConfig).toEqual(shared.cardTypeConfig);
  });

  it('keeps custom field rows on the shared path', () => {
    const state = makeDefaultStateFor('stamp');
    state.fields = [
      makeField({ id: 'custom-1', label: 'PROMO', value: '2x1', fieldGroup: 'secondary', order: 1 }),
    ];
    const shared = buildWalletDesignFromState(state);
    const ids = shared.googleRows.flatMap((row) => row.items.map((item) => item.id));
    expect(ids).toContain('custom-1');
  });
});
