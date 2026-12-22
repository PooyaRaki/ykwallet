import { formatTag } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { sendCommand } from '#src/core/apdu/apdu-transport.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { OPENPGP_INS, OPENPGP_PARAMS, CONFIG_KEY_DO_TAG } from '#src/core/openpgp/openpgp.constants.ts';

/**
 * Reads the configuration key record from private-use DO 0103. The card answers only after VERIFY PW1 in mode 82.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<Buffer>} The record as the card holds it (empty when never written); the caller zeroes it.
 * @throws {Error} If the card refuses the read (`ApduStatusError`) or the transport fails.
 */
export async function readConfigKeyRecord(transmit: Transmit): Promise<Buffer> {
  return await sendCommand(transmit, {
    ins: OPENPGP_INS.GET_DATA,
    params: OPENPGP_PARAMS.CONFIG_KEY_DO,
    data: Buffer.alloc(0),
    description: `GET DATA ${formatTag(CONFIG_KEY_DO_TAG)}`,
    expectResponse: true,
    sensitive: true,
  });
}

/**
 * Writes the configuration key record to private-use DO 0103, replacing what it held. The card accepts it only after
 * VERIFY PW1 in mode 82; an empty record clears the data object.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} record - The new record (not modified; the caller zeroes it).
 *
 * @throws {ApduStatusError} If the card refuses the write.
 */
export async function writeConfigKeyRecord(transmit: Transmit, record: Buffer): Promise<void> {
  await sendCommand(transmit, {
    ins: OPENPGP_INS.PUT_DATA,
    params: OPENPGP_PARAMS.CONFIG_KEY_DO,
    data: record,
    description: OPENPGP_MESSAGES.putData(OPENPGP_MESSAGES.command.configKey, formatTag(CONFIG_KEY_DO_TAG)),
    sensitive: true,
  });
}
