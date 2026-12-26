import { fakeBytes } from '#src/testing/faker.ts';
import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { timing } from '#src/testing/testing.constants.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import { createGuardModule } from '#src/core/guard/guard.module.ts';
import type { SigningWallet } from '#src/core/wallet/wallet.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import type { GuardRun, GuardRunOptions } from '#src/testing/guard-run.types.ts';

/**
 * Runs a command behind one of the guards. Its arguments are valid only when there are none.
 *
 * @param {(guards: GuardModule) => RouteGuard<Context>} pick - Which guard.
 * @param {GuardRunOptions} options - The readers, the keystrokes and the arguments.
 * @param {(context: Context) => Promise<void>} work - The command.
 *
 * @returns {Promise<GuardRun>} How it ended.
 */
export async function runBehindGuard<Context>(
  pick: (guards: GuardModule) => RouteGuard<Context>,
  options: GuardRunOptions,
  work: (context: Context) => Promise<void>,
): Promise<GuardRun> {
  const { typed = [], args = [], terminal = new FakeTerminal(), files = fakeConfig() } = options;
  typed.map((keys) => terminal.willType(keys));
  const signals = new FakeSignals();
  const { factory, contexts } = fakePcsc(...options.readerSets);
  const yubiKey = createYubiKeyModule({ createPcscContext: factory, timing });
  const config = createConfigModule(files.sources, fakeBytes);
  const io = { terminal, stdout: new FakeOutput(), stderr: terminal.screen, signals };
  const guards = createGuardModule({ ...io, yubiKey, config });
  const exitCode = await pick(guards).run(args, {
    check: (words: readonly string[]): void => {
      if (words.length > 0) {
        throw new Error(words.join(' '));
      }
    },
    run: (_args: readonly string[], context: Context): Promise<void> => work(context),
  });
  return { exitCode, stderr: terminal.screen.text, terminal, signals, contexts };
}

/**
 * The guard of a command that signs with the only Ethereum key.
 *
 * @param {GuardModule} guards - The guards.
 *
 * @returns {RouteGuard<SigningWallet>} The guard.
 */
export function anySigner(guards: GuardModule): RouteGuard<SigningWallet> {
  return guards.signer(() => ({ signer: undefined, acceptOldFirmware: true }));
}
