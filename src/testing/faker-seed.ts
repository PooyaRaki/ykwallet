// Seeds faker in every test file with the run's seed, which `faker-seed-reporter.ts` chose.
import { vi, inject } from 'vitest';
import { faker } from '@faker-js/faker';

// Workers are shared between test files (`isolate: false`). Dropping the module cache makes every file import its
// modules afresh, so a module that calls faker when it loads (`safe-tx-fixture.constants.ts`) draws from this file's
// seeded sequence, and `FAKER_SEED` replays a file the same way whichever files ran before it in the worker.
vi.resetModules();
faker.seed(inject('fakerSeed'));
