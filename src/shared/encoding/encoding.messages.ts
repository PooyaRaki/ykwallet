import { localize } from '#src/shared/i18n/localize.ts';

/** The English text of the encoding helpers: the reference every other locale follows. */
const EN = {
  /** A read past the end of a card response; the byte index and the response length follow. */
  truncatedResponse: (index: number, length: number): string => `Truncated card response (byte ${index} of ${length})`,
  /** A data object tag outside 0 to 0xFFFF. */
  invalidTag: (tag: number): string => `Invalid data object tag ${tag}`,
  /** A value that is not a Buffer. */
  notBuffer: 'must be a Buffer',
  /** A buffer of the wrong length; the required length in bytes follows. */
  wrongLength: (length: number): string => `must be exactly ${length} bytes`,
};

/** The German text of the encoding helpers. */
const DE: typeof EN = {
  truncatedResponse: (index: number, length: number): string =>
    `Abgeschnittene Kartenantwort (Byte ${index} von ${length})`,
  invalidTag: (tag: number): string => `Ungültiges Datenobjekt-Tag ${tag}`,
  notBuffer: 'muss ein Buffer sein',
  wrongLength: (length: number): string => `muss genau ${length} Bytes lang sein`,
};

/** The text of the encoding helpers, in the locale of the environment. */
export const ENCODING_MESSAGES: typeof EN = localize<typeof EN>({ en: EN, de: DE });
