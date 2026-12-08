/** Keys seen so far in an open JSON object, and whether the next string is a key. */
export interface ObjectFrame {
  readonly keys: Set<string>;
  expectKey: boolean;
}

/** An open container while scanning: an object, or `undefined` for an array. */
export type Frame = ObjectFrame | undefined;
