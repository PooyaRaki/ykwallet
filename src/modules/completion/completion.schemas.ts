import { z } from 'zod';
import { basename, isAbsolute } from 'node:path';
import { fieldValue } from '#src/core/router/field-value.ts';
import { optionsSchema } from '#src/core/router/options-schema.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import type { Shell, ShellEnvironment } from '#src/modules/completion/completion.types.ts';
import {
  SHELL,
  SHELL_VARIABLE,
  ZSH_FOLDER_VARIABLE,
  COMPLETION_INSTALL_PATH,
  COMPLETION_INSTALL_OPTIONS,
} from '#src/modules/completion/completion.constants.ts';

/** A shell with a completion script. */
const shellSchema: z.ZodType<Shell> = z.enum([SHELL.ZSH, SHELL.BASH], { message: COMPLETION_MESSAGES.shellFormat });

/** The arguments of `ykwallet completion install`: no option, then at most one shell; `undefined` asks for the user's. */
export const completionInstallArgumentsSchema: z.ZodType<Shell | undefined> = z
  .object({
    options: optionsSchema(COMPLETION_INSTALL_PATH, COMPLETION_INSTALL_OPTIONS),
    positionals: z.array(z.string()),
  })
  .transform(({ positionals }, context) => {
    const [shell, ...extra] = positionals;
    if (extra.length > 0) {
      context.addIssue({ code: 'custom', message: COMPLETION_MESSAGES.oneShell(COMPLETION_MESSAGES.usage) });
      return z.NEVER;
    }
    return shell === undefined ? undefined : (fieldValue(shellSchema, shell, 'shell', context) ?? z.NEVER);
  });

/** The environment variables that say which shell the user has and where its files are; the others are ignored. */
export const shellEnvironmentSchema: z.ZodType<ShellEnvironment, unknown> = z
  .object({ [SHELL_VARIABLE]: z.string().optional(), [ZSH_FOLDER_VARIABLE]: z.string().optional() })
  .transform((environment) => {
    const zshFolder = environment[ZSH_FOLDER_VARIABLE];
    return {
      shell: shellSchema.safeParse(basename(environment[SHELL_VARIABLE] ?? '')).data,
      zshFolder: zshFolder !== undefined && isAbsolute(zshFolder) ? zshFolder : undefined,
    };
  });
