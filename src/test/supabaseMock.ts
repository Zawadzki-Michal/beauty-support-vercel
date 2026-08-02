import { vi } from "vitest";

// Shared fake for @/lib/supabase's getSupabase(). Supabase's query builder is
// chainable and thenable (`await supabase.from(...).select(...).eq(...)`
// resolves without ever calling `.single()`), so every chain method below
// returns the same builder and the builder itself is awaitable.
//
// Usage:
//   vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));
//   const supabase = makeSupabaseMock({ client: { data: [...], error: null } });
//
// Pass an array per table to queue distinct results across repeated
// `.from("table")` calls in the same test (last entry repeats once drained).
export type QueryResult<T = unknown> = { data: T; error: { message: string } | null };

const CHAIN_METHODS = [
  "select",
  "insert",
  "update",
  "delete",
  "upsert",
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "like",
  "ilike",
  "in",
  "is",
  "not",
  "order",
  "limit",
  "range",
  "match",
] as const;

export function makeQueryBuilder(result: QueryResult) {
  const builder: Record<string, unknown> = {};
  for (const method of CHAIN_METHODS) {
    builder[method] = vi.fn(() => builder);
  }
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  builder.then = (onFulfilled: (r: QueryResult) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);
  builder.catch = (onRejected: (e: unknown) => unknown) => Promise.resolve(result).catch(onRejected);
  return builder;
}

export function makeSupabaseMock(tableResults: Record<string, QueryResult | QueryResult[]>) {
  const queues = new Map<string, QueryResult[]>();
  for (const [table, r] of Object.entries(tableResults)) {
    queues.set(table, Array.isArray(r) ? [...r] : [r]);
  }
  const from = vi.fn((table: string) => {
    const queue = queues.get(table);
    const result = queue && queue.length > 1 ? queue.shift()! : (queue?.[0] ?? { data: null, error: null });
    return makeQueryBuilder(result);
  });
  return { from };
}

export const ok = <T>(data: T): QueryResult<T> => ({ data, error: null });
export const dbError = (message: string): QueryResult<null> => ({ data: null, error: { message } });
