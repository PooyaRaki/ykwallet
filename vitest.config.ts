// Vitest runs the unit tests under src: one faker seed per run, the string matchers in every file, and a coverage gate.
import { defineConfig } from 'vitest/config';
import { availableParallelism } from 'node:os';
import type { ViteUserConfig } from 'vitest/config';
import { fakerSeedReporter } from '#src/testing/faker-seed-reporter.ts';

const config: ViteUserConfig = defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // The default output, plus the faker seed when a run fails.
    reporters: ['default', fakerSeedReporter()],
    setupFiles: ['src/testing/faker-seed.ts', 'src/testing/string-matchers-setup.ts'],
    // The tests check the English text, whatever language the shell running them uses.
    env: { LC_ALL: 'en_US.UTF-8' },
    // Test files share long-lived workers instead of one fresh worker each; `faker-seed.ts` resets the module cache
    // per file. Two workers per CPU: many tests wait on real timers, so a second worker keeps each CPU busy.
    isolate: false,
    maxWorkers: availableParallelism() * 2,
    coverage: {
      // Istanbul instruments only our sources. V8 coverage slows every script, the pure-JS hashes of the KDF tests
      // included, about tenfold, enough to time those tests out.
      provider: 'istanbul',
      reporter: ['text', 'lcov'],
      thresholds: { lines: 99, functions: 100 },
    },
  },
});

export default config;
