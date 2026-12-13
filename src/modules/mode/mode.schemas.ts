import { z } from 'zod';
import { fieldValue } from '#src/core/router/field-value.ts';
import { modeSchema } from '#src/core/config/config.schemas.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import type { ConnectivityMode } from '#src/core/config/config.types.ts';
import { MODE_PATH, MODE_OPTIONS } from '#src/modules/mode/mode.constants.ts';

/** The arguments of `ykwallet mode`: no option, then at most one mode; `undefined` asks for the current one. */
export const modeArgumentsSchema: z.ZodType<ConnectivityMode | undefined> = z
  .object({ options: optionsSchema(MODE_PATH, MODE_OPTIONS), positionals: z.array(z.string()) })
  .transform(({ positionals }, context) => {
    const [mode, ...extra] = positionals;
    if (extra.length > 0) {
      context.addIssue({ code: 'custom', message: MODE_MESSAGES.oneMode(MODE_MESSAGES.usage) });
      return z.NEVER;
    }
    if (mode === undefined) {
      return;
    }
    return fieldValue(modeSchema, mode, 'mode', context) ?? z.NEVER;
  });
