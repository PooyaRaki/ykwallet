import type { PinEntry } from '#src/core/card/card.types.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { isPinRefusal } from '#src/core/apdu/apdu-response.ts';
import { parsePwStatus } from '#src/core/openpgp/card-data.ts';
import { getData } from '#src/core/openpgp/openpgp-commands.ts';
import { DATA_OBJECT_TAG } from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Has the card check a typed PIN, and zeroes it on every path.
 *
 * @param {Buffer} pin - The typed PIN; zeroed here.
 * @param {(pin: Buffer) => Promise<void>} verify - Sends the PIN to the card; throws when the card refuses it.
 *
 * @returns {Promise<boolean>} `true` when the card accepted it, `false` for a wrong PIN.
 * @throws {Error} Any failure other than a wrong PIN.
 */
async function isPinAccepted(pin: Buffer, verify: (pin: Buffer) => Promise<void>): Promise<boolean> {
  try {
    await verify(pin);
    return true;
  } catch (error) {
    if (isPinRefusal(error)) {
      return false;
    }
    throw error;
  } finally {
    pin.fill(0);
  }
}

/**
 * Reads a PIN and has the card verify it, asking again after each wrong PIN while the card has tries left. The
 * count goes down by at least one each time, whatever the card reports, so a faulty card cannot make this ask forever.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {PinEntry} entry - How the PIN is asked for, and the tries the card reported before the first one.
 * @param {(pin: Buffer) => Promise<void>} verify - Sends one PIN to the card; throws when the card refuses it.
 *
 * @throws {Error} If no try is left, or on any card failure other than a wrong PIN.
 */
export async function verifyTypedPin(
  transmit: Transmit,
  entry: PinEntry,
  verify: (pin: Buffer) => Promise<void>,
): Promise<void> {
  let { triesLeft }: PinEntry = entry;
  while (!(await isPinAccepted(await entry.readPin(triesLeft), verify))) {
    entry.onWrongPin();
    const status = parsePwStatus(await getData(transmit, DATA_OBJECT_TAG.PW_STATUS));
    const reported = entry.reference === 'user' ? status.pinTriesLeft : status.adminPinTriesLeft;
    triesLeft = Math.min(reported, triesLeft - 1);
    if (triesLeft <= 0) {
      throw new Error(entry.blockedMessage);
    }
  }
}
