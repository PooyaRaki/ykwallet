import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { answering } from '#src/testing/recording-transmit.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import type { RandomBytes } from '#src/shared/secrets/random.types.ts';
import { sendWrongPin, activateOpenPgp, terminateOpenPgp } from '#src/protocol/openpgp/openpgp-reset-commands.ts';

/**
 * Wraps {@link fakeBytes} so a test can see what the random source handed out.
 *
 * @returns {{ random: RandomBytes; given: Buffer[] }} The source, and a copy of every buffer it returned.
 */
function recordingRandom(): { random: RandomBytes; given: Buffer[] } {
  const given: Buffer[] = [];
  /**
   * Returns random bytes and keeps a copy.
   *
   * @param {number} length - How many bytes.
   *
   * @returns {Buffer} The bytes.
   */
  const random: RandomBytes = (length: number): Buffer => {
    const bytes = fakeBytes(length);
    given.push(Buffer.from(bytes));
    return bytes;
  };
  return { random, given };
}

describe('sendWrongPin', () => {
  it.each([
    ['user', '00200081'],
    ['admin', '00200083'],
  ] as const)('sends a VERIFY for the %s PIN with 8 random bytes', async (reference, header) => {
    const card = answering('63 C2');
    const { random, given } = recordingRandom();
    await sendWrongPin(card.transmit, reference, random);
    const [apdu] = card.copies;
    expect(apdu?.subarray(0, 4).toString('hex').toUpperCase()).toBe(header);
    expect(apdu?.subarray(5, 13)).toEqual(given[0]);
    expect(apdu?.[4]).toBe(8);
  });

  it('zeroes the APDU after sending it', async () => {
    const card = answering('63 C1');
    await sendWrongPin(card.transmit, 'user', fakeBytes);
    expect(card.live[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it.each(['63 C0', '63 C2', '69 83', '69 82'])('resolves when the card answers %s', async (response) => {
    await expect(sendWrongPin(answering(response).transmit, 'user', fakeBytes)).resolves.toBeUndefined();
  });

  it('rejects any other refusal with the status error', async () => {
    await expect(sendWrongPin(answering('6A 80').transmit, 'admin', fakeBytes)).rejects.toBeInstanceOf(ApduStatusError);
  });

  it('rejects when the card accepts the random PIN', async () => {
    await expect(sendWrongPin(answering('90 00').transmit, 'user', fakeBytes)).rejects.toThrow(
      'The card accepted a random PIN',
    );
  });
});

describe('terminateOpenPgp and activateOpenPgp', () => {
  it.each([
    ['terminateOpenPgp', terminateOpenPgp, '00E60000'],
    ['activateOpenPgp', activateOpenPgp, '00440000'],
  ] as const)('%s sends its command', async (_name, command, header) => {
    const card = answering('90 00');
    await command(card.transmit);
    expect(card.copies[0]?.toString('hex').toUpperCase()).toBe(header);
  });

  it.each([terminateOpenPgp, activateOpenPgp])('rejects a refusal', async (command) => {
    await expect(command(answering('69 85').transmit)).rejects.toBeInstanceOf(ApduStatusError);
  });
});
