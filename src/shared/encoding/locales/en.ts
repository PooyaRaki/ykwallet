/** The English text of the encoding helpers: the reference every other locale follows. */
export const EN = {
  /** A read past the end of a card response; the byte index and the response length follow. */
  truncatedResponse: (index: number, length: number): string => `Truncated card response (byte ${index} of ${length})`,
  /** A data object tag outside 0 to 0xFFFF. */
  invalidTag: (tag: number): string => `Invalid data object tag ${tag}`,
  /** A value that is not a Buffer. */
  notBuffer: 'must be a Buffer',
  /** A buffer of the wrong length; the required length in bytes follows. */
  wrongLength: (length: number): string => `must be exactly ${length} bytes`,
};
