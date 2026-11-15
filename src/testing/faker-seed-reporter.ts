// Vitest reporter: picks the faker seed of the whole run, and prints it only when the run fails, to replay it.
import process from 'node:process';
import { faker } from '@faker-js/faker';
import type { Vitest, Reporter, TestRunEndReason } from 'vitest/node';

/**
 * Builds the reporter that owns the run's faker seed: `FAKER_SEED` if set, random otherwise. Every test file receives
 * it as `fakerSeed`, which `faker-seed.ts` seeds faker with.
 *
 * @returns {Reporter} Provides the seed when Vitest starts, and prints the replay command when the run fails.
 */
export function fakerSeedReporter(): Reporter {
  // biome-ignore lint/style/noProcessEnv: test-only seed override, read once per run.
  const { FAKER_SEED: requested }: NodeJS.ProcessEnv = process.env;
  const seed: number = requested === undefined ? faker.seed() : Number(requested);
  return {
    /**
     * Hands the seed to every test file.
     *
     * @param {Vitest} vitest - The Vitest instance of the run.
     */
    onInit(vitest: Vitest): void {
      vitest.provide('fakerSeed', seed);
    },
    /**
     * Prints how to replay the run with the same faker values, if it failed.
     *
     * @param {readonly unknown[]} _modules - The test files of the run (unused).
     * @param {readonly unknown[]} _errors - Errors outside any test (unused; they fail the run too).
     * @param {TestRunEndReason} reason - How the run ended.
     */
    onTestRunEnd(_modules: readonly unknown[], _errors: readonly unknown[], reason: TestRunEndReason): void {
      if (reason === 'failed') {
        process.stderr.write(`faker seed: ${seed} (replay with FAKER_SEED=${seed} yarn test)\n`);
      }
    },
  };
}
