/** Postgres / node-pg error fields we care about. */
export type PgError = {
  code?: string;
  constraint?: string;
  detail?: string;
  schema?: string;
  table?: string;
};

/**
 * Unwrap Drizzle's `Failed query` wrapper to the underlying node-pg error.
 * Returns `err` itself when it already looks like a pg error.
 */
export function getPgError(err: unknown): PgError | null {
  if (!err || typeof err !== 'object') return null;

  if ('cause' in err && err.cause && typeof err.cause === 'object') {
    return err.cause as PgError;
  }

  if ('code' in err) {
    return err as PgError;
  }

  return null;
}

/** Unique violation — Postgres SQLSTATE `23505`. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const pgErr = getPgError(err);
  if (!pgErr || pgErr.code !== '23505') return false;
  if (constraint != null) return pgErr.constraint === constraint;
  return true;
}
