import { sha256, sha512 } from '@noble/hashes/sha2.js';

/** Hash constructors for the supported KDF hash algorithms. Apart from the other constants, which help texts read. */
export const HASHES = { sha256, sha512 } as const;
