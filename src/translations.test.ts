import { join, dirname } from 'node:path';
import { faker } from '@faker-js/faker';
import { glob } from 'node:fs/promises';
import { fakeLocaleName } from '#src/testing/faker.ts';
import type { Locale } from '#src/shared/i18n/i18n.types.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { LOCALES, DEFAULT_LOCALE } from '#src/shared/i18n/i18n.constants.ts';

/** The `src/` folder: this test sits at its root. */
const SOURCE_DIR: string = import.meta.dirname;

/** Every messages file, relative to `src/`. */
const MESSAGES_FILES: readonly string[] = await Array.fromAsync(glob('**/*.messages.ts', { cwd: SOURCE_DIR }));

/** Every module with text: the folders that hold a messages file or a `locales/` folder, relative to `src/`. */
const MODULES: readonly string[] = [
  ...new Set([
    ...MESSAGES_FILES.map((file) => dirname(file)),
    ...(await Array.fromAsync(glob('**/locales', { cwd: SOURCE_DIR }))).map((folder) => dirname(folder)),
  ]),
];

/** The locales held against the English reference. */
const TRANSLATIONS: readonly Locale[] = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

/** One recognizable text per argument position of a message; more positions than any message takes. */
const MARKERS: readonly string[] = faker.helpers.uniqueArray(faker.string.uuid, 8);

/** The answers a person types, which the guides quote: each key of a catalog, with the prompt that names it. */
const TYPED_ANSWERS = [
  { file: 'modules/setup/setup.messages.ts', answer: 'overwriteAnswer', prompt: 'overwritePrompt' },
  { file: 'modules/setup/setup.messages.ts', answer: 'seedDoneAnswer', prompt: 'seedDonePrompt' },
  { file: 'modules/safe/sign/sign.messages.ts', answer: 'confirmAnswer', prompt: 'confirmPrompt' },
  { file: 'core/yubikey/yubikey.messages.ts', answer: 'lastPinTryAnswer', prompt: 'lastPinTryPrompt' },
  {
    file: 'core/yubikey/yubikey.messages.ts',
    answer: 'offerEncryptionAnswers.yes',
    prompt: 'offerEncryptionPrompt',
  },
  {
    file: 'core/yubikey/yubikey.messages.ts',
    answer: 'offerEncryptionAnswers.notNow',
    prompt: 'offerEncryptionPrompt',
  },
  {
    file: 'core/yubikey/yubikey.messages.ts',
    answer: 'offerEncryptionAnswers.never',
    prompt: 'offerEncryptionPrompt',
  },
] as const;

/**
 * Stands for an argument of any type a message takes: it reads as its marker, and as a list of one command or option.
 *
 * @param {string} marker - The text the argument shows as.
 *
 * @returns {readonly object[]} The argument.
 */
function fakeArgument(marker: string): readonly object[] {
  return [{ name: marker, names: [marker], summary: marker, toString: (): string => marker }];
}

/**
 * Lists every text of a catalog by its key path. A message with values is called with one marker per parameter, and a
 * list of lines counts as one text, since a translation may break its lines elsewhere.
 *
 * @param {unknown} value - The catalog, or a part of it.
 * @param {string} path - The key path of that part.
 *
 * @returns {readonly (readonly [string, string])[]} Each key path with its text.
 */
function textsOf(value: unknown, path: string): readonly (readonly [string, string])[] {
  if (typeof value === 'function') {
    return [[path, String(Reflect.apply(value, undefined, MARKERS.slice(0, value.length).map(fakeArgument)))]];
  }
  if (Array.isArray(value)) {
    return [[path, value.join('\n')]];
  }
  if (typeof value === 'object' && value !== null) {
    const entries: readonly (readonly [string, unknown])[] =
      value instanceof Map ? [...value.entries()] : Object.entries(value);
    return entries.flatMap(([key, part]) => textsOf(part, `${path}.${key}`));
  }
  return [[path, String(value)]];
}

/**
 * Loads a messages file afresh in a locale.
 *
 * @param {string} file - The file, relative to `src/`.
 * @param {Locale} locale - The locale to load it in.
 *
 * @returns {Promise<ReadonlyMap<string, string>>} Every text by its key path, which starts with the export's name.
 */
async function loadTexts(file: string, locale: Locale): Promise<ReadonlyMap<string, string>> {
  vi.stubEnv('LC_ALL', fakeLocaleName(locale));
  vi.resetModules();
  const catalog: unknown = await import(join(SOURCE_DIR, file));
  vi.unstubAllEnvs();
  vi.resetModules();
  return new Map(textsOf(catalog, '').map(([path, text]) => [path.split('.').slice(2).join('.'), text]));
}

/**
 * Lists the markers a text shows, in the order of the message's parameters.
 *
 * @param {string} text - A text from {@link textsOf}.
 *
 * @returns {readonly string[]} The markers in it.
 */
function markersIn(text: string): readonly string[] {
  return MARKERS.filter((marker) => text.includes(marker));
}

describe('the supported locales', () => {
  it.each(MODULES)('each have their file in %s, and no other locale does', async (module) => {
    const files = await Array.fromAsync(glob('locales/*', { cwd: join(SOURCE_DIR, module) }));
    expect(new Set(files)).toStrictEqual(new Set(LOCALES.map((locale) => join('locales', `${locale}.ts`))));
  });

  it.each(MODULES)('each have every key of %s', async (module) => {
    const file = MESSAGES_FILES.find((path) => dirname(path) === module) ?? '';
    const keysByLocale = new Map<Locale, readonly string[]>();
    for (const locale of LOCALES) {
      keysByLocale.set(locale, [...(await loadTexts(file, locale)).keys()]);
    }
    const allKeys = [...new Set([...keysByLocale.values()].flat())];

    expect(allKeys).not.toHaveLength(0);
    for (const [locale, keys] of keysByLocale) {
      expect(
        allKeys.filter((key) => !keys.includes(key)),
        `keys missing in ${locale}`,
      ).toStrictEqual([]);
    }
  });
});

describe.each(TRANSLATIONS)('the %s translation', (locale) => {
  it.each(MESSAGES_FILES)('shows the same values in each text of %s', async (file) => {
    const reference = await loadTexts(file, DEFAULT_LOCALE);
    const translation = await loadTexts(file, locale);

    expect(translation).not.toStrictEqual(reference);
    for (const [path, text] of reference) {
      expect(translation.get(path), path).not.toBe('');
      expect(markersIn(translation.get(path) ?? ''), path).toStrictEqual(markersIn(text));
    }
  });

  it.each(TYPED_ANSWERS)('keeps the answer $answer as the guides quote it, and names it', async (typed) => {
    const reference = await loadTexts(typed.file, DEFAULT_LOCALE);
    const translation = await loadTexts(typed.file, locale);
    const answer = reference.get(typed.answer);

    expect(translation.get(typed.answer)).toBe(answer);
    expect(translation.get(typed.prompt)).toContain(`"${answer}"`);
  });

  it('keeps the letters of a yes/no answer', async () => {
    const reference = await loadTexts('core/terminal/terminal.messages.ts', DEFAULT_LOCALE);
    const translation = await loadTexts('core/terminal/terminal.messages.ts', locale);

    expect(translation.get('yes')).toBe(reference.get('yes'));
    expect(translation.get('yesNoAnswers')).toBe(reference.get('yesNoAnswers'));
  });
});
