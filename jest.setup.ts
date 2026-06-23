/**
 * Global Jest setup shared across all packages and services.
 *
 * Configures the `fast-check` property-based testing harness with the
 * project-wide defaults required by the design's testing strategy:
 *   - minimum of 100 runs per property
 *   - a stable seed in CI for reproducible failures
 *   - verbose counterexample reporting
 */
import * as fc from 'fast-check';

const FC_NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 100);

fc.configureGlobal({
  numRuns: FC_NUM_RUNS,
  verbose: fc.VerbosityLevel.VeryVerbose,
  // In CI we pin the seed for reproducibility; locally fast-check randomizes.
  ...(process.env.CI ? { seed: 0x5eed } : {}),
});

// Reasonable default timeout for property tests (which run many iterations).
jest.setTimeout(30_000);
