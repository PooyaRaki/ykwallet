import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { configPath } from '#src/core/config/config-path.ts';
import { languageFileSchema } from '#src/core/config/language.schemas.ts';
import type { ConfigSources, LanguageModule } from '#src/core/config/config.types.ts';

/**
 * Reads the language from the configuration file. It never fails: a file it cannot use is reported later, by the
 * command that needs it.
 *
 * @param {ConfigSources} sources - The environment, the home directory and the files.
 *
 * @returns {Promise<Locale | undefined>} The language, or `undefined` when the file gives no supported one.
 */
async function loadLanguage(sources: ConfigSources): Promise<Locale | undefined> {
  try {
    return languageFileSchema.parse(JSON.parse(await sources.files.readText(configPath(sources))));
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
