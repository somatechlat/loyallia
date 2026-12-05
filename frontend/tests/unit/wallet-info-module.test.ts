/**
 * Unit tests for the Google Wallet info module row assembly (INF-03).
 *
 * Locks the infoModuleData.labelValueRows contract shared by the studio
 * preview, the pass preview and the backend builder: designer order, two
 * columns per row, only card-info fields.
 */
import { describe, it, expect } from 'vitest';
import { buildInfoModuleRows, type InfoModuleSourceField } from '@/lib/wallet-info-module';

const fields: InfoModuleSourceField[] = [
  { id: 'card-info-terms', label: 'Términos de uso', value: '{terms}', order: 0 },
  { id: 'card-info-total_visits', label: 'Visitas totales', value: '{total_visits}', order: 1 },
  { id: 'card-info-points_balance', label: 'Balance de puntos', value: '{points_balance}', order: 2 },
];

describe('buildInfoModuleRows', () => {
  it('pairs fields two columns per row in designer order', () => {
    const rows = buildInfoModuleRows(fields);

    expect(rows).toEqual([
      {
        columns: [
          { label: 'Términos de uso', value: '{terms}' },
          { label: 'Visitas totales', value: '{total_visits}' },
        ],
      },
      { columns: [{ label: 'Balance de puntos', value: '{points_balance}' }] },
    ]);
  });

  it('resolves field templates through the provided resolver', () => {
    const rows = buildInfoModuleRows(fields, (v) => v.replace(/[{}]/g, ''));

    expect(rows[0]!.columns.map((c) => c.value)).toEqual(['terms', 'total_visits']);
    expect(rows[1]!.columns[0]!.value).toBe('points_balance');
  });

  it('sorts by designer order regardless of array position', () => {
    const shuffled = [fields[2]!, fields[0]!, fields[1]!];
    const rows = buildInfoModuleRows(shuffled);

    expect(rows[0]!.columns.map((c) => c.label)).toEqual(['Términos de uso', 'Visitas totales']);
    expect(rows[1]!.columns.map((c) => c.label)).toEqual(['Balance de puntos']);
  });

  it('ignores fields that are not card-info fields', () => {
    const rows = buildInfoModuleRows([
      { id: 'bf-custom', label: 'Custom', value: 'x', order: 0 },
      ...fields,
    ]);

    expect(rows.flatMap((r) => r.columns)).toHaveLength(3);
    expect(rows.flatMap((r) => r.columns).some((c) => c.label === 'Custom')).toBe(false);
  });

  it('returns no rows when no card-info fields are enabled', () => {
    expect(buildInfoModuleRows([{ id: 'bf-1', label: 'A', value: 'b', order: 0 }])).toEqual([]);
    expect(buildInfoModuleRows([])).toEqual([]);
  });
});
