import type { ReadText } from '#src/shared/files/files.types.ts';
import { FILE_NOT_FOUND } from '#src/shared/files/files.constants.ts';

/**
 * Reads a file that may not exist.
 *
 * @param {ReadText} readText - Reads the file system.
 * @param {string} path - The file.
 *
 * @returns {Promise<string | undefined>} The file's content, or `undefined` when there is no file.
 * @throws {Error} If the file exists but cannot be read.
 */
export async function readOptionalText(readText: ReadText, path: string): Promise<string | undefined> {
  try {
    return await readText(path);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === FILE_NOT_FOUND) {
      return undefined;
    }
    throw error;
  }
}
