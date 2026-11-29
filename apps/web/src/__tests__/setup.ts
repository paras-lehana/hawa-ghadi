/**
 * Test setup: jest-dom matchers, and after every test a clean DOM, address, storage and stubs, so
 * no test depends on another's share link or session. Each test stubs the fetch replies it needs.
 */
import '@testing-library/jest-dom/vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import { reloadHousehold } from '../lib/household-state';

// The side-effect import above gives the types and registers the matchers once per worker process;
// a worker that runs a second test file reuses that cached module and would not register them on
// the new file's `expect` ("Invalid Chai property: toBeVisible"). Registering here runs for every file.
expect.extend(matchers);

// jsdom has no layout, so scrolling is a no-op it would otherwise log as "not implemented".
beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  reloadHousehold();
  delete document.documentElement.dataset['theme'];
  delete document.documentElement.dataset['motion'];
});
