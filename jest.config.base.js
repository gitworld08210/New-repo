/**
 * Shared Jest configuration consumed by every package/service.
 * Individual packages extend this via `module.exports = { ...base, ... }`.
 *
 * Property-based tests use `fast-check` and are wired in through the
 * `jest.setup.ts` global setup file (configures a minimum of 100 runs
 * per property, in line with the design's testing strategy).
 */
/** @type {import('jest').Config} */
const baseConfig = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: ['**/*.test.ts', '**/*.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json', 'node'],
  setupFilesAfterEnv: ['<rootDir>/../../jest.setup.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts', '!src/**/index.ts', '!src/main.ts'],
  coverageThreshold: {
    global: {
      lines: 80,
      statements: 80,
      branches: 70,
      functions: 80,
    },
  },
  clearMocks: true,
  restoreMocks: true,
  passWithNoTests: true,
};

module.exports = baseConfig;
