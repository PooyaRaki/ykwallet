/**
 * Code points that must never reach the terminal as is: controls (C0, DEL, C1), format characters (bidi overrides,
 * zero-width), surrogates, private-use and unassigned code points, line and paragraph separators, and every space
 * other than U+0020.
 */
export const UNPRINTABLE =
  /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u{a0}\u{1680}\u{2000}-\u{200a}\u{202f}\u{205f}\u{3000}]/gu;
