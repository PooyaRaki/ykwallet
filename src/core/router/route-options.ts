import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { OptionTypes, RouteOption } from '#src/core/router/router.types.ts';

/**
 * Describes the options a command declares, for its route.
 *
 * @param {OptionTypes} types - The options, keyed by the long flag without its dashes.
 * @param {Readonly<Record<string, string>>} summaries - One line on each option, by the same keys.
 *
 * @returns {readonly RouteOption[]} The options, in the order declared.
 * @throws {Error} If an option has no summary, a wiring mistake.
 */
export function routeOptions(types: OptionTypes, summaries: Readonly<Record<string, string>>): readonly RouteOption[] {
  return Object.entries(types).map(([name, type]) => {
    const flag = `--${name}`;
    const summary = summaries[name];
    if (summary === undefined) {
      throw new Error(ROUTER_MESSAGES.noOptionSummary(flag));
    }
    return { flag, doesTakeValue: type === 'string', summary };
  });
}
