/**
 * Vitest configuration for the web SPA.
 *
 * Responsibility: run component tests in jsdom with jest-dom matchers, and fail the coverage
 * run below the web floor. Boundary: reuses the Vite config so tests transform JSX exactly the
 * way the production build does.
 */
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

/** The one stylesheet a test reads (tokens-contrast.test.ts). */
const TOKEN_SHEET = /styles[\\/]tokens\.css/;

/**
 * The coverage floor `npm run test:coverage` enforces, just under the measured run (lines 97.5%,
 * statements 96.1%, functions 96.7%, branches 84.0%, TESTING.md): a real slide fails the build.
 * Branches sit lower because each JSX conditional counts both arms.
 */
const COVERAGE_THRESHOLDS = { lines: 95, statements: 93, functions: 95, branches: 83 } as const;

/**
 * A component journey (type, click, await a re-render) in jsdom takes about 1 s alone and past
 * vitest's 5 s default on a busy machine (several workers, a build running beside it), so the
 * limit leaves four times the measured time before a real hang fails the run.
 */
const TEST_TIMEOUT_MS = 20_000;

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      testTimeout: TEST_TIMEOUT_MS,
      setupFiles: ['./src/__tests__/setup.ts'],
      include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
      // Stylesheets are not processed in tests, except the token sheet, which the
      // contrast test reads as text (`?raw`) to measure every colour pair.
      css: { include: [TOKEN_SHEET] },
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/__tests__/**', 'src/main.tsx'],
        reporter: ['text-summary', 'json-summary'],
        thresholds: COVERAGE_THRESHOLDS,
      },
    },
  }),
);
