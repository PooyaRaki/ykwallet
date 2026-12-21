/** The English text of the validation helpers: the reference every other locale follows. */
export const EN = {
  /** A value that failed its schema: what was validated, then the schema's explanation. */
  invalid: (context: string, details: string): string => `Invalid ${context}: ${details}`,
  /** An address that is not valid. */
  invalidAddress: 'must be a 0x-prefixed 20-byte address with a valid checksum (or all lower case)',
};
