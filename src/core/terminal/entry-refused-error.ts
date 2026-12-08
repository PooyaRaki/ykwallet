/** Thrown when a typed entry (a PIN or passphrase) is refused locally, so the user can type it again. */
export class EntryRefusedError extends Error {
  override readonly name = 'EntryRefusedError';
}
