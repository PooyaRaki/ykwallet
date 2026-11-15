// Seeds faker once per test run and prints the seed.
import process from 'node:process';
import { faker } from '@faker-js/faker';

// biome-ignore lint/style/noProcessEnv: test-only seed override, read once at preload.
const { FAKER_SEED: requested }: NodeJS.ProcessEnv = process.env;
const seed = requested === undefined ? faker.seed() : faker.seed(Number(requested));
process.stderr.write(`faker seed: ${seed} (replay with FAKER_SEED=${seed})\n`);
