/** Thrown when a visible answer has a character that cannot be part of any accepted answer. */
export class InvalidAnswerError extends Error {
  override readonly name = 'InvalidAnswerError';
}
