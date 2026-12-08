import type { Hex } from 'viem';
import { drawBox } from '#src/core/terminal/layout.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/style.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import type { WipeWarningKind } from '#src/modules/setup/setup.types.ts';
import { CARD_RESET_MESSAGES } from '#src/modules/setup/card-reset.messages.ts';

/**
 * Shows the red box that warns the card is about to be wiped: every OpenPGP key deleted and both PINs back to the
 * factory values.
 *
 * @param {WipeWarningKind} kind - `lastTry` before the final admin PIN try, `blocked` on a card already blocked.
 * @param {Hex | undefined} address - Address of the key in the signature slot, or `undefined` for an empty slot.
 * @param {PromptIo} io - Provides the stream to print to.
 */
export function showWipeWarning(kind: WipeWarningKind, address: Hex | undefined, io: PromptIo): void {
  const paint = painterFor(io.stderr);
  const lines = [CARD_RESET_MESSAGES.wipeWarningHead[kind], ...CARD_RESET_MESSAGES.wipeWarningBody];
  if (address !== undefined) {
    lines.push(`${CARD_RESET_MESSAGES.wipeWarningKey}${paint(address, 'value')}`);
  }
  io.stderr.write(
    `\n${drawBox(lines, { title: `${EMOJI.alert} ${CARD_RESET_MESSAGES.wipeWarningTitle[kind]}`, role: 'danger' }, paint)}`,
  );
}
