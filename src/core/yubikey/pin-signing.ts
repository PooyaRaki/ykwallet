import type { Hex } from 'viem';
import { signWithCard } from '#src/core/card/card-signer.ts';
import { retryEntry } from '#src/core/terminal/entry-retry.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import type { PromptIo } from '#src/core/terminal/terminal.types.ts';
import { writeLine, painterFor } from '#src/core/terminal/painter.ts';
import type { CardInfo, PinEntry } from '#src/core/card/card.types.ts';
import { PW1_MAX_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { OPENPGP_MESSAGES } from '#src/core/openpgp/openpgp.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { isValidPinLength } from '#src/core/openpgp/openpgp-validators.ts';
import { EntryRefusedError } from '#src/core/terminal/entry-refused-error.ts';
import { readMaskedInput, readVisibleLine } from '#src/core/terminal/tty-input.ts';
import { signWithAuthenticationKey } from '#src/core/card/authentication-signer.ts';
import type { PinSigningRequest, DigestSigningRequest } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Reads the user PIN masked, once, and checks its length (nothing is sent to the card).
 *
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {Promise<Buffer>} The PIN bytes; the caller must zero them. A refused PIN is zeroed already.
 * @throws {EntryRefusedError} If the PIN is not 6 to 127 bytes.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function readUserPin(io: PromptIo): Promise<Buffer> {
  const pin = await readMaskedInput(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.pinPrompt,
    label: YUBIKEY_MESSAGES.pinLabel,
    maxBytes: PW1_MAX_LENGTH,
  });
  if (!isValidPinLength(pin.length)) {
    pin.fill(0);
    throw new EntryRefusedError(OPENPGP_MESSAGES.pinLength);
  }
  return pin;
}

/**
 * Runs right before the PIN prompt: prints the remaining PIN tries and, on the last try, requires the user to type
 * `yes` first, so a mistyped PIN does not block the card unnoticed. A blocked PIN is refused earlier, by the card
 * policy gate; it is refused here too, as a second line of defence.
 *
 * @param {number} triesLeft - Tries the card reports as remaining for the PIN.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @throws {Error} If the PIN is blocked, or on the last try if the answer is not `yes`.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function confirmPinTries(triesLeft: number, io: PromptIo): Promise<void> {
  const line = `${EMOJI.tries} ${YUBIKEY_MESSAGES.pinTriesLabel}: ${triesLeft}`;
  io.stderr.write(`${triesLeft > 1 ? line : painterFor(io.stderr)(line, 'danger')}\n`);
  if (triesLeft === 0) {
    throw new Error(CARD_MESSAGES.pinBlocked);
  }
  if (triesLeft > 1) {
    return;
  }
  const answer = await readVisibleLine(io.terminal, io.stderr, {
    prompt: YUBIKEY_MESSAGES.lastPinTryPrompt,
    label: YUBIKEY_MESSAGES.lastPinTryLabel,
    validAnswers: [YUBIKEY_MESSAGES.lastPinTryAnswer],
  });
  if (answer !== YUBIKEY_MESSAGES.lastPinTryAnswer) {
    throw new Error(YUBIKEY_MESSAGES.pinEntryAborted);
  }
}

/**
 * Builds the PIN entry of a card session: each time, it shows the PIN tries left (asking for `yes` on the last one), then
 * reads the user PIN masked. A PIN of the wrong length is asked again without spending a try.
 *
 * Every user PIN goes through here, so a card without PIN hashing is refused here too, whatever the card policy checked
 * at discovery: the PIN never crosses USB in plaintext.
 *
 * @param {CardInfo} info - What the card in the session reports about its PIN tries and its KDF.
 * @param {PromptIo} io - The terminal to read from and the stream to print to.
 *
 * @returns {PinEntry} The entry; the PIN it reads is zeroed by `verifyTypedPin`.
 * @throws {Error} `CARD_MESSAGES.kdfOff` if PIN hashing is off.
 */
export function createPinEntry(info: CardInfo, io: PromptIo): PinEntry {
  if (info.kdf.kind === 'none') {
    throw new Error(CARD_MESSAGES.kdfOff);
  }
  return {
    triesLeft: info.pinTriesLeft,
    readPin: async (triesLeft: number): Promise<Buffer> => {
      await confirmPinTries(triesLeft, io);
      return await retryEntry(() => readUserPin(io), io);
    },
    onWrongPin: (): void => writeLine(io.stderr, `${EMOJI.unavailable} ${YUBIKEY_MESSAGES.wrongPin}`, 'warning'),
  };
}

/**
 * Signs a hash with the verified card: shows the PIN tries left (asking for `yes` on the last one), reads the user PIN
 * masked and has the card verify it (a wrong PIN is asked again while tries are left), announces the touch, and checks
 * the signature recovers to the card's address.
 *
 * @param {PinSigningRequest} request - The session, the verified identity, the hash and the prompt streams.
 *
 * @returns {Promise<Hex>} The 65-byte signature.
 * @throws {Error} If the PIN is blocked, a card command fails, or the signature does not recover to the
 * address.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function signWithPin(request: PinSigningRequest): Promise<Hex> {
  const { transmit, identity, hash, io } = request;
  return await signWithCard({
    transmit,
    hash,
    signer: identity.address,
    kdf: identity.info.kdf,
    pinEntry: createPinEntry(identity.info, io),
    onAwaitingTouch: (): void => writeLine(io.stderr, `${EMOJI.touch} ${YUBIKEY_MESSAGES.touchRequest}`, 'prompt'),
  });
}

/**
 * Signs digests with the verified card's Bitcoin key: shows the PIN tries left (asking for `yes` on the last one),
 * reads the user PIN masked (a wrong PIN is asked again while tries are left), then for each digest announces its touch
 * (`n of N` when there are several) and checks the signature against the card's Bitcoin key.
 *
 * @param {DigestSigningRequest} request - The session, the verified identity, the digests and the prompt streams.
 *
 * @returns {Promise<Buffer[]>} One 64-byte compact low-S signature per digest, in digest order.
 * @throws {Error} If the PIN is blocked, a card command fails, or a signature does not verify.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
export async function signDigestsWithPin(request: DigestSigningRequest): Promise<Buffer[]> {
  const { transmit, identity, digests, io } = request;
  return await signWithAuthenticationKey({
    transmit,
    digests,
    publicKey: identity.publicKey,
    kdf: identity.info.kdf,
    pinEntry: createPinEntry(identity.info, io),
    onAwaitingTouch: (index: number, total: number): void => {
      const notice = total === 1 ? YUBIKEY_MESSAGES.touchRequest : YUBIKEY_MESSAGES.touchRequestOf(index, total);
      writeLine(io.stderr, `${EMOJI.touch} ${notice}`, 'prompt');
    },
  });
}
