import type { PromptIo } from '#src/terminal/terminal.types.ts';
import type { AvailableYubiKey } from '#src/device/yubikey.types.ts';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import type { CliDependencies } from '#src/features/common/common.types.ts';

/** Everything `yksafe address` needs from the outside world. */
export interface AddressDependencies extends CliDependencies {
  /** Source of the random challenge the card signs. */
  readonly random: RandomBytes;
}

/** What the proof inside the card session needs. */
export interface AddressSessionContext {
  /** The dependencies of the command. */
  readonly deps: AddressDependencies;
  /** The terminal to read the PIN from and the stream to print to. */
  readonly io: PromptIo;
  /** The key selected during discovery. */
  readonly key: AvailableYubiKey;
}
