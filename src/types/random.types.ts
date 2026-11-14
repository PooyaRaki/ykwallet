/**
 * A source of cryptographically secure random bytes.
 * Production passes `randomBytes` from `node:crypto`; tests pass a faker-backed function.
 */
export type RandomBytes = (length: number) => Buffer;
