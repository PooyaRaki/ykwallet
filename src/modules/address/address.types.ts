import type { ProofAccess } from '#src/core/guard/guard.types.ts';
import type { GuardedCommand } from '#src/core/router/router.types.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';

/** What the address module is built from: stdout and randomness. */
export interface AddressModuleDependencies {
  /** Where the proven address is printed. */
  readonly stdout: TextOutput;
  /** Source of the random challenge (`node:crypto` randomBytes in production). */
  readonly random: RandomBytes;
}

/** The `address` module: its command, run with a YubiKey the PIN guard unlocked. */
export type AddressModule = GuardedCommand<ProofAccess>;
