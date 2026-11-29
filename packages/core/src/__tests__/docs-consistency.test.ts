/**
 * Tests that the root documents tell the truth about the repository.
 *
 * Responsibility: every relative link and every backticked file path in the root markdown files
 * points at something that exists, the test counts in TESTING.md add up, and the package, the
 * README, TESTING.md and the CHANGELOG name the same version. Boundary: reads the working tree only; it cannot count tests
 * from inside a test, so it guards the documents against each other and against dead paths.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
/** Folders that hold no documented source: dependencies, build output, private notes. */
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'docs', 'test-results']);
/** Local-only files the documents mention but the repository must not contain. */
const LOCAL_ONLY = new Set(['apps/server/.env']);
const PATH_LIKE =
  /^(?:(?:packages|apps|e2e|scripts|\.github)\/[\w./@-]+|[\w-]+\.(?:md|ts|tsx|sh|css|json|ya?ml|c?js|mjs))$/;

const DOCS = readdirSync(ROOT).filter((name) => name.endsWith('.md'));

/** Every file under the repository as a root-relative path, skipping `SKIPPED_DIRS`. */
function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : listFiles(dir, relative);
    return [relative];
  });
}

const FILES = listFiles(ROOT);
const BASENAMES = new Set(FILES.map((file) => file.split('/').pop()));

/** Link targets and backticked repository paths a document mentions. */
function referencesIn(text: string): string[] {
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1] ?? '');
  const ticks = [...text.matchAll(/`([^`\n]+)`/g)].map((match) => match[1] ?? '');
  return [
    ...links.filter((target) => !/^(?:https?:|mailto:|#)/.test(target)),
    ...ticks.filter((t) => PATH_LIKE.test(t)),
  ];
}

function resolves(reference: string): boolean {
  const clean = (reference.split('#')[0] ?? '').replace(/:\d+(?:-\d+)?$/, '').replace(/\/$/, '');
  if (clean === '' || /[*{}]|\.\.\./.test(clean) || LOCAL_ONLY.has(clean)) return true;
  // A path into an ignored folder (docs/, dist/ …) is not in the repository, even if it exists on this machine.
  if (SKIPPED_DIRS.has(clean.split('/')[0] ?? '')) return false;
  if (!clean.includes('/')) return BASENAMES.has(clean) || existsSync(join(ROOT, clean));
  return existsSync(join(ROOT, clean));
}

function intFrom(text: string, pattern: RegExp, group = 1): number {
  const found = pattern.exec(text)?.[group];
  if (found === undefined) throw new Error(`pattern not found in the document: ${String(pattern)}`);
  return Number(found);
}

const read = (name: string): string => readFileSync(join(ROOT, name), 'utf8');

describe('the root documents', () => {
  it('exist for every document the README sends an evaluator to', () => {
    expect(DOCS).toEqual(
      expect.arrayContaining([
        'README.md',
        'ARCHITECTURE.md',
        'GENAI_ARCHITECTURE.md',
        'SECURITY.md',
        'TESTING.md',
        'ACCESSIBILITY.md',
        'EVALUATION_MAPPING.md',
        'CHANGELOG.md',
      ]),
    );
  });

  it.each(DOCS)('%s: every link and file path it mentions exists', (doc) => {
    const missing = referencesIn(read(doc)).filter((reference) => !resolves(reference));
    expect(missing).toEqual([]);
  });

  it('state test counts whose parts add up to the total', () => {
    const testing = read('TESTING.md');
    const total = intFrom(testing, /^(\d+) automated tests/m);
    const parts = [
      intFrom(testing, /`packages\/core\/src\/__tests__`\s*\|\s*(\d+)\s*\|/),
      intFrom(testing, /`apps\/server\/src\/__tests__`\s*\|\s*(\d+)\s*\|/),
      intFrom(testing, /`apps\/web\/src\/__tests__`\s*\|\s*(\d+)\s*\|/),
    ];
    expect(parts.reduce((sum, part) => sum + part, 0)).toBe(total);
  });

  it('name one version: the package, the README, TESTING.md and the newest CHANGELOG entry', () => {
    const manifest: unknown = JSON.parse(read('package.json'));
    const version =
      typeof manifest === 'object' && manifest !== null && 'version' in manifest
        ? String(manifest.version)
        : '';
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(read('README.md')).toContain(`Version ${version} `);
    expect(read('TESTING.md')).toContain(`at version ${version}.`);
    expect(/^## (\S+)/m.exec(read('CHANGELOG.md'))?.[1]).toBe(version);
  });
});
