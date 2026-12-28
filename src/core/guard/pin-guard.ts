import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { RouteGuard } from '#src/core/router/router.types.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import type { ContextCommand } from '#src/core/router/router.types.ts';
import { runCommand, withRawTerminal } from '#src/core/terminal/command-runner.ts';
import type { GuardKind, GuardModuleDependencies } from '#src/core/guard/guard.types.ts';
import type { TextOutput, InteractivePhase } from '#src/core/terminal/terminal.types.ts';
import type { OpenCard, IdentifiedCard, ChoosableYubiKey } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Runs work on an open card, then closes the session. When the work succeeded, a failed close is only a warning: its
 * result stands, and a card that was pulled out has forgotten the PIN anyway.
 *
 * @param {OpenCard<IdentifiedCard>} card - The session.
 * @param {TextOutput} stderr - Where the warning is written.
 * @param {() => Promise<void>} work - What to do on the card.
 *
 * @throws {unknown} Whatever `work` throws, never the failed close.
 */
async function runThenClose(
  card: OpenCard<IdentifiedCard>,
  stderr: TextOutput,
  work: () => Promise<void>,
): Promise<void> {
  let hasSucceeded = false;
  try {
    await work();
    hasSucceeded = true;
  } finally {
    try {
      await card.close();
    } catch {
      if (hasSucceeded) {
        writeLine(stderr, `${EMOJI.alert} ${GUARD_MESSAGES.closeFailed}`, 'warning');
      }
    }
  }
}

/**
 * Builds a guard that lets a command start only once the user chose a YubiKey and that card accepted the PIN its
 * kind asks for.
 *
 * In order: check the arguments, open the raw terminal, list the YubiKeys, let the user choose, open one exclusive
 * session, ask for the PIN, run the command, and close the session with a card reset. A signal does the same reset. The
 * PIN itself is never kept: only the card remembers it was right, until the reset.
 *
 * @param {GuardModuleDependencies} deps - The process streams and signals, and the YubiKey module.
 * @param {GuardKind<K, I, Context>} kind - Which YubiKeys, which PIN, and what the command gets.
 *
 * @returns {RouteGuard<Context>} The guard, to attach to routes with `guardRoute`.
 */
export function createPinGuard<K extends ChoosableYubiKey, I extends IdentifiedCard, Context>(
  deps: GuardModuleDependencies,
  kind: GuardKind<K, I, Context>,
): RouteGuard<Context> {
  const { stderr, yubiKey } = deps;

  /**
   * Chooses, opens and unlocks a YubiKey, and runs the command with it.
   *
   * @param {InteractivePhase} phase - The raw terminal and the installed signal handlers.
   * @param {readonly string[]} args - The command's arguments, already checked.
   * @param {ContextCommand<Context>} command - The command.
   *
   * @throws {Error} If no YubiKey is chosen, the PIN is refused, or the command fails.
   */
  async function runUnlocked(
    phase: InteractivePhase,
    args: readonly string[],
    command: ContextCommand<Context>,
  ): Promise<void> {
    const io = { terminal: phase.terminal, stderr };
    const { canKeyRepeat, refusedMessage }: GuardKind<K, I, Context> = kind;
    const choice = { signer: kind.signerOf?.(args), canKeyRepeat, refusedMessage };
    const key = await yubiKey.select(await kind.discover(args), choice, io);
    const card = await kind.open(key);
    const release = phase.signalHandlers.guardSession(card.close);
    try {
      await runThenClose(card, stderr, async () => {
        await kind.unlock(card, io);
        await command.run(args, kind.contextOf({ io, key, card }));
      });
    } finally {
      release();
    }
  }

  return {
    run: (args: readonly string[], command: ContextCommand<Context>): Promise<number> =>
      runCommand(stderr, async () => {
        command.check(args);
        await withRawTerminal(deps, (phase) => runUnlocked(phase, args, command));
      }),
  };
}
