import { fakeCard } from '#src/testing/fake-card.ts';
import { fakePcsc } from '#src/testing/fake-pcsc.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { timing } from '#src/testing/testing.constants.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import type { SlotIdentity } from '#src/core/card/card.types.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { OpenCard } from '#src/core/yubikey/yubikey.types.ts';
import { openCardSession } from '#src/core/yubikey/card-session.ts';
import { readAnyKeyIdentity } from '#src/core/card/card-identity.ts';
import { verifyUserPin } from '#src/core/openpgp/openpgp-commands.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { readConfigKeyRecord } from '#src/core/openpgp/config-key-data.ts';
import { FINGERPRINT_LENGTH } from '#src/core/openpgp/openpgp.constants.ts';
import { SIGN_COMMANDS, CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { sameKey, sameCard, sameAnyKey, sameBitcoinKey } from '#src/core/yubikey/same-card.ts';
import { fakePin, fakeBytes, fakeScalar, fakeVersion, fakeReaderName } from '#src/testing/faker.ts';

/** A session opened to a listed card, and what it runs over. */
interface OpenedSession {
  readonly session: OpenCard<SlotIdentity>;
  readonly readers: FakeReader[];
  readonly contexts: FakeContext[];
}

/**
 * Opens a session to a card, in the reader discovery listed it in.
 *
 * @param {FakeCard} listed - The card discovery read.
 * @param {FakeCard} [afterReset] - The card in that reader from the second connection on; the same by default.
 *
 * @returns {Promise<OpenedSession>} The session, the readers and the contexts created so far.
 */
async function openSession(listed: FakeCard, afterReset: FakeCard = listed): Promise<OpenedSession> {
  const name = fakeReaderName();
  const readers = [new FakeReader(name, { card: listed }), new FakeReader(name, { card: afterReset })];
  const { factory, contexts } = fakePcsc(...readers.map((reader) => [reader]));
  const key = { available: true, readerName: name, serial: listed.serial, address: listed.address } as const;
  const session = await openCardSession(
    { createPcscContext: factory, timing },
    name,
    sameCard({ ...key, keyId: listed.address, firmwareVersion: fakeVersion() }),
  );
  return { session, readers, contexts };
}

describe('openCardSession', () => {
  it('reads who the card is, and closes once with a reset however often it is asked', async () => {
    const card = fakeCard();
    const { session, readers, contexts } = await openSession(card);

    expect(session.identity.info.serial).toBe(card.serial);
    await Promise.all([session.close(), session.close()]);
    expect(readers[0]?.disconnectCount).toBe(1);
    expect(areAllResetAndReleased(readers, contexts)).toBe(true);
  });

  it('refuses a command outside the named allowlist before it reaches the card', async () => {
    const card = fakeCard();
    const { session } = await openSession(card);
    const sent = card.headers.length;

    await expect(readConfigKeyRecord(session.transmitWith(SIGN_COMMANDS))).rejects.toThrow();
    expect(card.headers).toHaveLength(sent);
    await session.close();
  });

  it('forgets the PIN on a reset, and still reaches the card with the same transmit', async () => {
    const card = fakeCard();
    const { session } = await openSession(card);
    const transmit = session.transmitWith(CONFIG_KEY_COMMANDS);
    await verifyUserPin(transmit, Buffer.from(fakePin()), card.kdf);
    expect(await readConfigKeyRecord(transmit)).toHaveLength(0);

    await session.reset();

    await expect(readConfigKeyRecord(transmit)).rejects.toThrow('SW=6982');
    await session.close();
  });

  it('refuses another card found after a reset', async () => {
    const { session, readers, contexts } = await openSession(fakeCard(), fakeCard());

    await expect(session.reset()).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readers[0]?.name ?? ''));
    await session.close();
    expect(areAllResetAndReleased(readers, contexts)).toBe(true);
  });

  it('refuses another card found by a recheck', async () => {
    const [listed, other] = [fakeCard(), fakeCard()];
    const inReader = { card: listed };
    const { session, readers } = await openSession({
      ...listed,
      transmit: (apdu: Buffer): Promise<Buffer> => inReader.card.transmit(apdu),
    });

    await session.recheck();
    inReader.card = other;

    await expect(session.recheck()).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readers[0]?.name ?? ''));
    await session.close();
  });

  it('leaves nothing connected when it is closed while it resets', async () => {
    const { session, readers, contexts } = await openSession(fakeCard());

    const resetting = session.reset();
    await session.close();

    await expect(resetting).rejects.toThrow(YUBIKEY_MESSAGES.gone(readers[0]?.name ?? ''));
    expect(readers.some((reader) => reader.connected)).toBe(false);
    expect(areAllResetAndReleased(readers, contexts)).toBe(true);
  });

  it('leaves nothing connected when the card is not the listed one', async () => {
    const reader = new FakeReader(fakeReaderName(), { card: fakeCard() });
    const { factory, contexts } = fakePcsc([reader]);
    const refusal = new Error(YUBIKEY_MESSAGES.keyChanged(reader.name));

    await expect(
      openCardSession({ createPcscContext: factory, timing }, reader.name, () => Promise.reject(refusal)),
    ).rejects.toThrow(refusal);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });
});

/** Two cards with the same serial but other keys, and two with the same keys but other serials. */
const lookalikes: (() => readonly [FakeCard, FakeCard])[] = [
  (): readonly [FakeCard, FakeCard] => {
    const card = fakeCard();
    return [card, fakeCard({ serial: card.serial })];
  },
  (): readonly [FakeCard, FakeCard] => {
    const keys = { privateKey: fakeScalar(), authPrivateKey: fakeScalar() };
    return [fakeCard(keys), fakeCard(keys)];
  },
];

describe.each(lookalikes)('the same-card checks, for a lookalike', (cards) => {
  it('accept the listed card and refuse the lookalike', async () => {
    const [card, lookalike] = cards();
    const readerName = fakeReaderName();
    const listed = { available: true, readerName, serial: card.serial, firmwareVersion: fakeVersion() } as const;
    const signer = { ...listed, address: card.address, keyId: card.address };
    const publicKey = card.bitcoinPublicKey;
    const checks = [
      sameCard(signer),
      sameKey(signer),
      sameAnyKey({ ...listed, keyId: (await readAnyKeyIdentity(card.transmit)).keyId }),
      sameBitcoinKey({ ...listed, publicKey, keyId: publicKey.toString('hex') }),
    ];

    for (const check of checks) {
      expect((await check(card.transmit)).info.serial).toBe(card.serial);
      await expect(check(lookalike.transmit)).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readerName));
    }
  });
});

describe('sameAnyKey, for a key that is not secp256k1', () => {
  it('tells it by its fingerprint: accepts the listed card and refuses the same serial with another key', async () => {
    const fingerprint = fakeBytes(FINGERPRINT_LENGTH);
    const card = fakeCard({ foreignKey: true, fingerprint });
    const lookalike = fakeCard({ foreignKey: true, serial: card.serial });
    const readerName = fakeReaderName();
    const listed = { available: true, readerName, serial: card.serial, firmwareVersion: fakeVersion() } as const;
    const check = sameAnyKey({ ...listed, keyId: fingerprint.toString('hex') });

    expect((await check(card.transmit)).info.serial).toBe(card.serial);
    await expect(check(lookalike.transmit)).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readerName));
  });
});
