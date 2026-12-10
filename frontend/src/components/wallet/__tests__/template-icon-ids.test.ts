/**
 * Icon ids baked into system templates and default configs must resolve
 * against the real icon library (or be image URLs).
 *
 * `IconRenderer` paints an unknown id as a bare fallback circle, so a
 * pseudo-id like `gift-box` or `coffee-filled` silently replaces the intended
 * motif on the card face (WD-5: the preview shows designed data, never an
 * accident). This pin exists because every preset used such pseudo-ids before
 * the library knew the real ones.
 */

import { describe, it, expect } from 'vitest';

import { SYSTEM_TEMPLATES } from '@/components/wallet/templates/registry';
import { getIconById } from '@/components/wallet/icon-library';
import { getDefaultCardTypeConfig } from '@/components/wallet/types/card-type-config';
import { CARD_TYPES } from '@/components/programs/constants';

/** Config keys whose values are icon-library ids or image URLs. */
const ICON_KEYS = new Set([
  'stampIcon',
  'stampFilledIcon',
  'coinIcon',
  'tierBadge',
  'tierBadgeIcons',
  'benefitsListIcons',
  'boxGraphic',
  'referralIcon',
  'rewardBadgeIcon',
  'friendAvatarPlaceholder',
  'referralChainIcon',
  'ambassadorBadge',
  'companyLogoUrl',
  'buildingIcon',
  'departmentBadge',
  'crownIcon',
  'ticketGraphic',
  'punchIcon',
]);

function isImageUrl(v: string): boolean {
  return v.startsWith('http') || v.startsWith('/') || v.startsWith('data:');
}

/** Collect `(path, id)` for every plain icon id inside a config tree. */
function collectIconIds(node: unknown, where: string, out: Array<{ path: string; id: string }>): void {
  if (Array.isArray(node)) {
    node.forEach((item, i) => collectIconIds(item, `${where}[${i}]`, out));
    return;
  }
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    if (ICON_KEYS.has(key)) {
      const ids = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : typeof value === 'string' ? [value] : [];
      for (const id of ids) {
        if (id && !isImageUrl(id)) out.push({ path: `${where}.${key}`, id });
      }
      continue;
    }
    collectIconIds(value, `${where}.${key}`, out);
  }
}

function expectRealIconIds(source: unknown, label: string): void {
  const found: Array<{ path: string; id: string }> = [];
  collectIconIds(source, label, found);
  for (const { path, id } of found) {
    expect(getIconById(id), `${path} references unknown icon id "${id}"`).toBeDefined();
  }
}

describe('system template icon ids resolve against the icon library', () => {
  for (const tpl of SYSTEM_TEMPLATES) {
    it(`${tpl.id} (${tpl.name})`, () => {
      expectRealIconIds(tpl, tpl.id);
    });
  }
});

describe('default card-type configs use only real icon ids', () => {
  for (const ct of CARD_TYPES) {
    it(`getDefaultCardTypeConfig('${ct.value}')`, () => {
      expectRealIconIds(getDefaultCardTypeConfig(ct.value as never), ct.value);
    });
  }
});
