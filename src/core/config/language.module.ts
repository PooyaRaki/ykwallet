import { isLocale } from '#src/shared/i18n/locale.ts';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { languagePath } from '#src/core/config/config-path.ts';
import type { ConfigSources, LanguageModule } from '#src/core/config/config.types.ts';

/**
 * Picks the language out of the parsed language file. A plain check, not a zod schema: every start needs it.
 *
 * @param {unknown} file - The parsed JSON, untrusted.
 *
 * @returns {Locale | undefined} The language, or `undefined` when the file gives no supported one.
 */
function languageOf(file: unknown): Locale | undefined {
  if (typeof file !== 'object' || file === null || !('language' in file)) {
    return undefined;
  }
  return isLocale(file.language) ? file.language : undefined;
}

/**
 * Reads the language from its file. It never fails: a file it cannot use leaves the system's language.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 *
 * @returns {Promise<Locale | undefined>} The language, or `undefined` when the file gives no supported one.
 */
async function loadLanguage(sources: ConfigSources): Promise<Locale | undefined> {
  try {
    return languageOf(JSON.parse(await sources.files.readText(languagePath(sources))));
  } catch {
    return undefined;
  }
}

/**
 * Builds the language module. Text is picked while the code loads, so `src/main.ts` asks this module first: nothing it
 * imports may import a messages file.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 *
 * @returns {LanguageModule} Reads the language setting.
 */
export function createLanguageModule(sources: ConfigSources): LanguageModule {
  return { load: (): Promise<Locale | undefined> => loadLanguage(sources) };
}
