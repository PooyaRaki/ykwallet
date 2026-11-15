// Registers the string matchers in every test file (a Vitest `setupFiles` entry).
import { expect } from 'vitest';
import { toEndWith, toStartWith } from '#src/testing/string-matchers.ts';

expect.extend({ toEndWith, toStartWith });
