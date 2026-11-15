// Adds the run's faker seed to what Vitest's `provide` and `inject` carry.
import type {} from 'vitest';

declare module 'vitest' {
  interface ProvidedContext {
    /** The faker seed of the whole run, chosen once by `faker-seed-reporter.ts`. */
    fakerSeed: number;
  }
}
