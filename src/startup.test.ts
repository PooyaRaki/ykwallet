import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { expect, describe, test as it } from 'vitest';
import { LOADED_IMPORT_PATTERN } from '#src/testing/testing.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/**
 * Collects every project file that loads together with one file, following its static imports.
 *
 * @param {string} entry - The first file, relative to `src/`.
 *
 * @returns {Promise<ReadonlySet<string>>} The files, relative to `src/`, the first one included.
 */
async function filesLoadedWith(entry: string): Promise<ReadonlySet<string>> {
  const files = new Set([entry]);
  // A set also visits what is added while it is walked.
  for (const file of files) {
    const source = await readFile(join(SOURCE_DIR, file), 'utf8');
    for (const [path] of source.matchAll(LOADED_IMPORT_PATTERN)) {
      files.add(path);
    }
  }
  return files;
}

describe('main.ts', () => {
  it('loads no text before it knows the language', async () => {
    const files = await filesLoadedWith('main.ts');
    expect(files).toContain('core/config/language.module.ts');
    expect([...files].filter((file) => file.endsWith('.messages.ts'))).toStrictEqual([]);
  });
});
