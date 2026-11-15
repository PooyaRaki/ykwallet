// Adds the matchers of `string-matchers.ts` to the type of `expect(...)`.
import type {} from 'vitest';

declare module 'vitest' {
  interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> {
    /** Passes when the received string starts with `prefix`. */
    toStartWith: (prefix: string) => R;
    /** Passes when the received string ends with `suffix`. */
    toEndWith: (suffix: string) => R;
  }
}
