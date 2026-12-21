/**
 * Quotes a text so a POSIX shell, zsh or bash reads it as written and never runs any of it.
 *
 * @param {string} text - The text.
 *
 * @returns {string} The text in single quotes.
 */
export function shellQuote(text: string): string {
  // A single quote cannot be escaped inside single quotes: end them, add an escaped quote, and start them again.
  const escaped = text.replaceAll("'", String.raw`'\''`);
  return `'${escaped}'`;
}
