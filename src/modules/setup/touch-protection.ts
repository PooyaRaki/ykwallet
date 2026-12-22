import { readCardInfo } from '#src/core/card/card-info.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { KEY_SLOT } from '#src/core/openpgp/openpgp.constants.ts';
import type { WriteHooks } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { putData } from '#src/core/openpgp/openpgp-admin-commands.ts';
import { TOUCH_FIXED_UIF } from '#src/modules/setup/setup.constants.ts';

/**
 * Sets the touch policy of both keys to `fixed`. Run it after the keys are written: a touch policy belongs to its key,
 * so replacing a key turns it off, whatever the card reported before. A slot that still reports `fixed` is left alone,
 * since the card refuses any write to it.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card (PW3 verified).
 * @param {WriteHooks['progress']} progress - Shows the progress line of each write.
 *
 * @throws {Error} If the card info cannot be read or a write fails.
 */
export async function fixTouchPolicies(transmit: Transmit, progress: WriteHooks['progress']): Promise<void> {
  const { touch, authTouch } = SETUP_MESSAGES.writeStep;
  const info = await readCardInfo(transmit);
  if (info.signatureTouchPolicy !== 'fixed') {
    progress(touch.progress);
    await putData(transmit, KEY_SLOT.signature.uif, TOUCH_FIXED_UIF, touch.name);
  }
  if (info.authenticationTouchPolicy !== 'fixed') {
    progress(authTouch.progress);
    await putData(transmit, KEY_SLOT.authentication.uif, TOUCH_FIXED_UIF, authTouch.name);
  }
}
