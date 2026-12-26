import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import {
  readKeyIdentity,
  readSlotIdentity,
  readAddressIdentity,
  readBitcoinIdentity,
} from '#src/core/card/card-identity.ts';

describe('readKeyIdentity', () => {
  it('selects OpenPGP, reads the card info and then the signature key, read-only', async () => {
    const card = fakeCard();
    const identity = await readKeyIdentity(card.transmit);
    expect(identity.address).toBe(card.address);
    expect(identity.info.serial).toBe(card.serial);
    expect(identity.info.firmwareVersion).toStrictEqual({ major: 5, minor: 7, patch: 2 });
    expect(card.headers).toStrictEqual([
      '00A40400',
      '00CA004F',
      '00F10000',
      '00CA00D6',
      '00CA00D8',
      '00CA00C4',
      '00CA00F9',
      '00CA006E',
      '00478100',
    ]);
  });
});

describe('readKeyIdentity with an empty signature slot', () => {
  it('refuses a card whose fingerprint is all zero and whose public key cannot be read (6A88)', async () => {
    const card = fakeCard({ emptySlot: true });
    await expect(readKeyIdentity(card.transmit)).rejects.toThrow(CARD_MESSAGES.emptySlot);
  });

  it('accepts a key imported without a fingerprint: an all-zero fingerprint with a readable public key', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    expect(await readKeyIdentity(card.transmit)).toMatchObject({ address: card.address });
  });
});

describe('readSlotIdentity', () => {
  it('returns the address of a card with a key', async () => {
    const card = fakeCard();
    expect(await readSlotIdentity(card.transmit)).toMatchObject({ address: card.address });
  });

  it('returns an undefined address for an all-zero fingerprint and a public key read refused with 6A88', async () => {
    const card = fakeCard({ emptySlot: true });
    const identity = await readSlotIdentity(card.transmit);
    expect(identity.address).toBeUndefined();
    expect(identity.info.serial).toBe(card.serial);
  });

  it('returns the address of a key whose fingerprint is all zero', async () => {
    const card = fakeCard({ fingerprint: Buffer.alloc(20) });
    expect(await readSlotIdentity(card.transmit)).toMatchObject({ address: card.address });
  });

  it('fails when a fingerprint is set but the public key cannot be read', async () => {
    const empty = fakeCard({ emptySlot: true });
    const card = fakeCard();
    /**
     * Answers like `card`, but refuses READ PUBLIC KEY as `empty` does.
     *
     * @param {Buffer} apdu - The command APDU.
     *
     * @returns {Promise<Buffer>} The response.
     */
    function transmit(apdu: Buffer): Promise<Buffer> {
      return apdu.subarray(0, 4).toString('hex').toUpperCase() === '00478100'
        ? empty.transmit(apdu)
        : card.transmit(apdu);
    }
    await expect(readSlotIdentity(transmit)).rejects.toThrow('6A88');
  });
});

describe('readBitcoinIdentity', () => {
  it('reads the compressed authentication key', async () => {
    const card = fakeCard();

    const identity = await readBitcoinIdentity(card.transmit);

    expect(identity.publicKey).toStrictEqual(card.bitcoinPublicKey);
    expect(identity.info.serial).toBe(card.serial);
    expect(card.headers).not.toContain('00200082');
  });

  it('refuses an empty authentication slot', async () => {
    const card = fakeCard({ emptyAuthSlot: true });

    await expect(readBitcoinIdentity(card.transmit)).rejects.toThrow(CARD_MESSAGES.emptyBitcoinSlot);
  });

  it('refuses a key that is not a bitcoin key, pointing to setup', async () => {
    const card = fakeCard({ foreignAuthKey: true });

    await expect(readBitcoinIdentity(card.transmit)).rejects.toThrow(CARD_MESSAGES.notBitcoinKey);
  });

  it('reads a bitcoin key even when the signature slot is empty', async () => {
    const card = fakeCard({ emptySlot: true });

    expect((await readBitcoinIdentity(card.transmit)).publicKey).toStrictEqual(card.bitcoinPublicKey);
  });
});

describe('readAddressIdentity', () => {
  it('reads both keys', async () => {
    const card = fakeCard();
    const { ethereumKey, bitcoinKey } = await readAddressIdentity(card.transmit);
    expect(ethereumKey).toStrictEqual({ available: true, address: card.address });
    expect(bitcoinKey).toStrictEqual({ available: true, publicKey: card.bitcoinPublicKey });
  });

  it.each([
    ['is missing', { emptyAuthSlot: true }, CARD_MESSAGES.emptyBitcoinSlot],
    ['is another kind of key', { foreignAuthKey: true }, CARD_MESSAGES.notBitcoinKey],
    [
      'signs without a touch',
      { authUif: '00 20' },
      CARD_MESSAGES.policyRefused(CARD_MESSAGES.authenticationTouchPolicy('off')),
    ],
  ])(
    'still gives the address, and says why the Bitcoin key cannot be used, when it %s',
    async (_case, options, reason) => {
      const card = fakeCard(options);
      const { ethereumKey, bitcoinKey } = await readAddressIdentity(card.transmit);
      expect(ethereumKey).toStrictEqual({ available: true, address: card.address });
      expect(bitcoinKey).toStrictEqual({ available: false, reason });
    },
  );

  it.each([
    ['is missing', { emptySlot: true }, CARD_MESSAGES.emptySlot],
    ['is another kind of key', { foreignKey: true }, CARD_MESSAGES.notEthereumKey],
  ])(
    'still gives the Bitcoin key, and says why there is no address, when the Ethereum key %s',
    async (_case, options, reason) => {
      const card = fakeCard(options);
      const { ethereumKey, bitcoinKey } = await readAddressIdentity(card.transmit);
      expect(ethereumKey).toStrictEqual({ available: false, reason });
      expect(bitcoinKey).toStrictEqual({ available: true, publicKey: card.bitcoinPublicKey });
    },
  );

  it.each([
    ['neither key', { emptySlot: true, emptyAuthSlot: true }],
    ['only a Bitcoin key that signs without a touch', { emptySlot: true, authUif: '00 20' }],
  ])('refuses a card with %s', async (_case, options) => {
    const card = fakeCard(options);
    await expect(readAddressIdentity(card.transmit)).rejects.toThrow(CARD_MESSAGES.emptySlot);
  });
});
