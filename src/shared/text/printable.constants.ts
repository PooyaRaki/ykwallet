/**
 * Code points that must never reach the terminal as is: controls (C0, DEL, C1), format characters (bidi overrides,
 * zero-width), surrogates, private-use and unassigned code points, line and paragraph separators, and every space
 * other than U+0020.
 */
export const UNPRINTABLE =
  /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u{a0}\u{1680}\u{2000}-\u{200a}\u{202f}\u{205f}\u{3000}]/gu;

/** The printable ASCII range: what the visible line reader accepts, and the only bytes a BIP-39 passphrase may hold. */
export const PRINTABLE_ASCII = { FIRST: 0x20, LAST: 0x7e } as const;
