/**
 * Google Wallet info module (infoModuleData) row assembly — INF-03.
 *
 * The enabled `card-info-*` back fields become label/value rows paired two
 * columns per row. The same helper feeds the studio preview and the pass
 * preview so both always match the `infoModuleData.labelValueRows` the
 * backend puts on the issued pass.
 */

export interface InfoModuleColumn {
  label: string;
  value: string;
}

export interface InfoModuleRow {
  columns: InfoModuleColumn[];
}

export interface InfoModuleData {
  showLastUpdateTime: boolean;
  rows: InfoModuleRow[];
}

/** Designer back field shape consumed by the info module (subset of BackField). */
export interface InfoModuleSourceField {
  id: string;
  label: string;
  value: string;
  order: number;
}

/**
 * Pair the enabled card-info fields into `infoModuleData` rows.
 *
 * Fields keep designer order; each row holds up to two columns. `resolveValue`
 * turns the field's runtime template into display text (real data on the pass,
 * sample data in the previews).
 */
export function buildInfoModuleRows(
  fields: readonly InfoModuleSourceField[],
  resolveValue: (value: string) => string = (v) => v
): InfoModuleRow[] {
  const active = fields
    .filter((f) => f.id.startsWith('card-info-'))
    .sort((a, b) => a.order - b.order)
    .map((f) => ({ label: f.label, value: resolveValue(f.value) }));
  const rows: InfoModuleRow[] = [];
  for (let i = 0; i < active.length; i += 2) {
    rows.push({ columns: active.slice(i, i + 2) });
  }
  return rows;
}
