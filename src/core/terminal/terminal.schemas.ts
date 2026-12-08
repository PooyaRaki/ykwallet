import { z } from 'zod';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { KEY_CHOICE_PATTERN } from '#src/core/terminal/terminal.constants.ts';

/**
 * Builds the schema for a choice typed from a numbered list: it accepts `1` to `choices.length` (decimal digits
 * only) and turns the answer into the chosen item.
 *
 * @param {readonly T[]} choices - The items in the order they were listed.
 *
 * @returns {z.ZodType<T, string>} A schema that parses the typed number into the chosen item.
 */
export function listChoiceSchema<T>(choices: readonly T[]): z.ZodType<T, string> {
  const message = TERMINAL_MESSAGES.choiceRange(choices.length);
  return z
    .string()
    .regex(KEY_CHOICE_PATTERN, { message })
    .transform((answer, context) => {
      const choice = choices[Number(answer) - 1];
      if (choice === undefined) {
        context.addIssue({ code: 'custom', message });
        return z.NEVER;
      }
      return choice;
    });
}
