/** Thrown when the user aborts terminal input with Ctrl+C or Ctrl+D. */
export class InputCancelledError extends Error {
  override readonly name = 'InputCancelledError';
}
