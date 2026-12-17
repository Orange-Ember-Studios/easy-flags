/**
 * Rows returned by the libsql/D1 adapters are hybrid arrays: numeric indices
 * plus named, own-enumerable column properties (see toLibsqlRow in lib/db.ts).
 * Server-side code can use both access styles, but JSON.stringify serializes an
 * Array by index and drops the named properties, so API clients would receive
 * nameless value tuples. These helpers rebuild a plain object from the
 * non-numeric keys right before a response is serialized.
 */
export function toPlainObject<T = Record<string, unknown>>(row: unknown): T {
  if (!Array.isArray(row)) return row as T;
  const record = row as unknown as Record<string, unknown>;
  const plain: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (/^\d+$/.test(key)) continue;
    plain[key] = record[key];
  }
  return plain as T;
}

export function toPlainObjects<T = Record<string, unknown>>(rows: unknown[]): T[] {
  return rows.map((row) => toPlainObject<T>(row));
}
