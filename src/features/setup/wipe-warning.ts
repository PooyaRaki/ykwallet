import type { Hex } from 'viem';
import { drawBox } from '#src/terminal/layout.ts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import type { PromptIo } from '#src/terminal/terminal.types.ts';
import type { WipeWarningKind } from '#src/features/setup/setup.types.ts';
import {
  WIPE_WARNING_KEY,
  WIPE_WARNING_BODY,
  WIPE_WARNING_HEAD,
  WIPE_WARNING_TITLE,
} from '#src/features/setup/card-reset.constants.ts';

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
  const lines = [WIPE_WARNING_HEAD[kind], ...WIPE_WARNING_BODY];
  if (address !== undefined) {
    lines.push(`${WIPE_WARNING_KEY}${paint(address, 'value')}`);
  }
  io.stderr.write(
    `\n${drawBox(lines, { title: `${EMOJI.alert} ${WIPE_WARNING_TITLE[kind]}`, role: 'danger' }, paint)}`,
  );
}
