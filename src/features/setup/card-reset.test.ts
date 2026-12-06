import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { answerInstead } from '#src/testing/answer-override.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { fakeBytes, fakePublicKey } from '#src/testing/faker.ts';
import { readSlotIdentity } from '#src/device/yubikey-discovery.ts';
import { resetOpenPgpCard } from '#src/features/setup/card-reset.ts';
import {
  RESET_REFUSED_MESSAGE,
  RESET_STOPPED_MESSAGE,
  RESET_UNFINISHED_MESSAGE,
} from '#src/features/setup/card-reset.constants.ts';

const TERMINATE = '00E60000';
const ACTIVATE = '00440000';
const VERIFY_USER_PIN = '00200081';

describe('resetOpenPgpCard', () => {
  it('refuses a card whose admin PIN is not blocked, sending no PIN or reset command', async () => {
    const card = fakeSetupCard({ adminPinTries: faker.number.int({ min: 1, max: 3 }), publicKey: fakePublicKey() });
    await expect(resetOpenPgpCard(card.transmit, fakeBytes)).rejects.toThrow(RESET_REFUSED_MESSAGE);
    expect(card.headers).not.toContain('00200081');
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state.publicKey).toBeDefined();
  });

  it('blocks the user PIN, then wipes a card whose admin PIN is blocked', async () => {
    const userPinTries = faker.number.int({ min: 1, max: 3 });
    const card = fakeSetupCard({ adminPinTries: 0, userPinTries, publicKey: fakePublicKey() });
    await resetOpenPgpCard(card.transmit, fakeBytes);
    expect(card.headers.filter((header) => header === '00200081')).toHaveLength(userPinTries);
    expect(card.headers.indexOf(TERMINATE)).toBeLessThan(card.headers.indexOf(ACTIVATE));
    const { info, address } = await readSlotIdentity(card.transmit);
    expect(address).toBeUndefined();
    expect(info).toMatchObject({ pinTriesLeft: 3, adminPinTriesLeft: 3 });
  });

  it('wipes a card whose two PINs are already blocked, sending no wrong PIN', async () => {
    const card = fakeSetupCard({ adminPinTries: 0, userPinTries: 0, publicKey: fakePublicKey() });
    await resetOpenPgpCard(card.transmit, fakeBytes);
    expect(card.headers).not.toContain('00200081');
    expect(card.headers).toContain(ACTIVATE);
  });

  it('fails when the card refuses ACTIVATE FILE', async () => {
    const card = fakeSetupCard({ adminPinTries: 0 });
    const transmit = answerInstead(card.transmit, { [ACTIVATE]: '6985' });
    await expect(resetOpenPgpCard(transmit, fakeBytes)).rejects.toThrow('ACTIVATE FILE');
  });
});

describe('resetOpenPgpCard stopped before the wipe', () => {
  it('stops with advice, before TERMINATE, when a wrong user PIN gets an unexpected answer', async () => {
    const publicKey = fakePublicKey();
    const card = fakeSetupCard({ adminPinTries: 0, publicKey });
    const transmit = answerInstead(card.transmit, { [VERIFY_USER_PIN]: '6A80' });
    await expect(resetOpenPgpCard(transmit, fakeBytes)).rejects.toThrow(RESET_STOPPED_MESSAGE);
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state.publicKey).toEqual(publicKey);
  });

  it('stops with advice, before TERMINATE, when the user PIN is still not blocked', async () => {
    const card = fakeSetupCard({ adminPinTries: 0, publicKey: fakePublicKey() });
    const transmit = answerInstead(card.transmit, { [VERIFY_USER_PIN]: '63C2' });
    await expect(resetOpenPgpCard(transmit, fakeBytes)).rejects.toThrow(RESET_STOPPED_MESSAGE);
    expect(card.headers).not.toContain(TERMINATE);
  });
});

describe('resetOpenPgpCard after the wipe', () => {
  it('fails when the card does not read back blank with 3 tries each', async () => {
    const card = fakeSetupCard({ adminPinTries: 0, publicKey: fakePublicKey() });
    const transmit = answerInstead(card.transmit, { [TERMINATE]: '9000', [ACTIVATE]: '9000' });
    await expect(resetOpenPgpCard(transmit, fakeBytes)).rejects.toThrow(RESET_UNFINISHED_MESSAGE);
  });

  it('fails when the tries come back but the key is still in the slot', async () => {
    const publicKey = fakePublicKey();
    const card = fakeSetupCard({ adminPinTries: 0, publicKey });
    /**
     * Passes every APDU to the card, then puts the key back after ACTIVATE FILE, as a faulty card might.
     *
     * @param {Buffer} apdu - The command APDU.
     *
     * @returns {Promise<Buffer>} The card's answer.
     */
    const transmit: Transmit = async (apdu: Buffer): Promise<Buffer> => {
      const response = await card.transmit(apdu);
      if (apdu.subarray(0, 4).toString('hex').toUpperCase() === ACTIVATE) {
        card.state.publicKey = publicKey;
      }
      return response;
    };
    await expect(resetOpenPgpCard(transmit, fakeBytes)).rejects.toThrow(RESET_UNFINISHED_MESSAGE);
  });
});
