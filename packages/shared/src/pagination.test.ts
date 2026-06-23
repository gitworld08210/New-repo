import * as fc from 'fast-check';

import { clampPageSize, decodeCursor, encodeCursor } from './pagination';
import { MAX_PAGE_SIZE } from './constants';

describe('pagination cursor encoding', () => {
  it('round-trips a representative cursor (unit)', () => {
    const cursor = { timestamp: 1_704_067_200_000, id: 'user-uuid-123' };
    const encoded = encodeCursor(cursor);

    expect(encoded).not.toContain('|');
    expect(decodeCursor(encoded)).toEqual(cursor);
  });

  it('returns null for malformed cursor strings (edge case)', () => {
    expect(decodeCursor('!!!not-base64!!!')).toBeNull();
    expect(decodeCursor('')).toBeNull();
  });

  // Property-based test exercising the round-trip invariant across many inputs.
  it('decode(encode(c)) === c for all valid cursors (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          timestamp: fc.integer({ min: 0, max: 8_640_000_000_000_000 }),
          id: fc.string({ minLength: 1 }).filter((s) => !s.includes('\u0000')),
        }),
        (cursor) => {
          expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
        },
      ),
    );
  });
});

describe('clampPageSize', () => {
  it('uses the fallback for non-positive or non-finite requests', () => {
    expect(clampPageSize(0, 20)).toBe(20);
    expect(clampPageSize(-5, 20)).toBe(20);
    expect(clampPageSize(Number.NaN, 20)).toBe(20);
  });

  it('never exceeds MAX_PAGE_SIZE (property)', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.integer({ min: 1, max: MAX_PAGE_SIZE }),
        (requested, fallback) => {
          const result = clampPageSize(requested, fallback);
          expect(result).toBeGreaterThanOrEqual(1);
          expect(result).toBeLessThanOrEqual(MAX_PAGE_SIZE);
        },
      ),
    );
  });
});
