import { MAX_PAGE_SIZE } from './constants';

/**
 * Opaque cursor used for stable, time-ordered, cursor-based pagination across
 * services (feeds, messages, followers, notifications, ...).
 *
 * A cursor encodes the sort timestamp (ms since epoch) and the tie-breaking
 * entity id of the last item seen by the client.
 */
export interface Cursor {
  /** Sort timestamp in milliseconds since the Unix epoch. */
  timestamp: number;
  /** Entity id used as a deterministic tie-breaker. */
  id: string;
}

const SEPARATOR = '|';

/** Encode a {@link Cursor} into an opaque, URL-safe base64 string. */
export function encodeCursor(cursor: Cursor): string {
  const raw = `${cursor.timestamp}${SEPARATOR}${cursor.id}`;
  return Buffer.from(raw, 'utf8').toString('base64url');
}

/**
 * Decode an opaque cursor string back into a {@link Cursor}.
 * Returns `null` when the value is malformed rather than throwing, so callers
 * can treat an invalid cursor as "start from the beginning".
 */
export function decodeCursor(encoded: string): Cursor | null {
  try {
    const raw = Buffer.from(encoded, 'base64url').toString('utf8');
    const sep = raw.indexOf(SEPARATOR);
    if (sep === -1) return null;

    const timestamp = Number(raw.slice(0, sep));
    const id = raw.slice(sep + 1);
    if (!Number.isFinite(timestamp) || id.length === 0) return null;

    return { timestamp, id };
  } catch {
    return null;
  }
}

/** Clamp a requested page size into the inclusive range [1, MAX_PAGE_SIZE]. */
export function clampPageSize(requested: number, fallback: number): number {
  if (!Number.isFinite(requested) || requested <= 0) return fallback;
  return Math.min(Math.floor(requested), MAX_PAGE_SIZE);
}
