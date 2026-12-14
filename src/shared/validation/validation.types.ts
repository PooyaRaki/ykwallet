/** Keys seen so far in an open JSON object, and whether the next string is a key. */
export interface ObjectFrame {
  readonly keys: Set<string>;
  expectKey: boolean;
}

/** An open container while scanning: an object, or `undefined` for an array. */
export type Frame = ObjectFrame | undefined;

/** What scanning one character or string literal of JSON text found. */
export interface ScanStep {
  /** The index to scan next. */
  readonly next: number;
  /** A key already seen in the same object, decoded; `undefined` when there is none. */
  readonly duplicate: string | undefined;
}
