import type { MatcherState, SyncMatcherResult } from 'vitest';

/**
 * Builds the result of a string matcher.
 *
 * @param {MatcherState} context - Vitest's matcher context, for printing values.
 * @param {unknown} received - The value under test.
 * @param {string} expected - The prefix or suffix it should carry.
 * @param {'start' | 'end'} end - Which end of `received` to check.
 *
 * @returns {SyncMatcherResult} Passes when `received` is a string that starts (or ends) with `expected`.
 */
function stringEndResult(
  context: MatcherState,
  received: unknown,
  expected: string,
  end: 'start' | 'end',
): SyncMatcherResult {
  const isPassing: boolean =
    typeof received === 'string' && (end === 'start' ? received.startsWith(expected) : received.endsWith(expected));
  const not: string = isPassing ? 'not ' : '';
  return {
    pass: isPassing,
    message: (): string =>
      `expected ${context.utils.printReceived(received)} ${not}to ${end} with ${context.utils.printExpected(expected)}`,
  };
}

/**
 * Vitest matcher `toStartWith`: the received string starts with `prefix`.
 *
 * @param {MatcherState} this - Vitest's matcher context.
 * @param {unknown} received - The value under test.
 * @param {string} prefix - The text it should start with.
 *
 * @returns {SyncMatcherResult} The matcher result.
 */
export function toStartWith(this: MatcherState, received: unknown, prefix: string): SyncMatcherResult {
  return stringEndResult(this, received, prefix, 'start');
}

/**
 * Vitest matcher `toEndWith`: the received string ends with `suffix`.
 *
 * @param {MatcherState} this - Vitest's matcher context.
 * @param {unknown} received - The value under test.
 * @param {string} suffix - The text it should end with.
 *
 * @returns {SyncMatcherResult} The matcher result.
 */
export function toEndWith(this: MatcherState, received: unknown, suffix: string): SyncMatcherResult {
  return stringEndResult(this, received, suffix, 'end');
}
