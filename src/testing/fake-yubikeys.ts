import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { selectYubiKey } from '#src/core/yubikey/key-selection.ts';
import { fakeVersion, fakeReaderName } from '#src/testing/faker.ts';
import { assertAllowedApdu } from '#src/core/apdu/apdu-allowlist.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type {
  SessionWork,
  SessionAccess,
  ChoosableYubiKey,
  SelectableYubiKey,
  DiscoveredYubiKey,
  ConfigKeyStoreDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * A YubiKey module over fake cards: discovery lists them, selection is the real one, and a session talks to the card
 * with the session's allowlist enforced, as the real channel does.
 *
 * @param {readonly FakeCard[]} cards - The connected cards.
 * @param {readonly string[]} [busy] - The reasons of readers that could not be read (a card held by another program).
 *
 * @returns {ConfigKeyStoreDependencies['yubiKey']} The parts of the YubiKey module the configuration key store uses.
 * Discovery fails with `YUBIKEY_MESSAGES.notFound` when there is no reader at all, as the real one does.
 */
export function fakeYubiKeys(
  cards: readonly FakeCard[],
  busy?: readonly string[],
): ConfigKeyStoreDependencies['yubiKey'] {
  const keys: DiscoveredYubiKey<SelectableYubiKey>[] = [
    ...cards.map((card) => ({
      available: true as const,
      readerName: fakeReaderName(),
      serial: card.serial,
      firmwareVersion: fakeVersion(),
      address: card.address,
    })),
    ...(busy ?? []).map((reason) => ({ available: false as const, readerName: fakeReaderName(), reason })),
  ];
  return {
    discoverSetupCandidates: (): Promise<DiscoveredYubiKey<SelectableYubiKey>[]> =>
      keys.length === 0 ? Promise.reject(new Error(YUBIKEY_MESSAGES.notFound)) : Promise.resolve(keys),
    select: selectYubiKey,
    withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>): Promise<T> => {
      const card = cards.find((candidate) => candidate.serial === key.serial);
      if (card === undefined) {
        return Promise.reject(new Error(`no fake card ${key.serial}`));
      }
      /**
       * Sends one APDU to the card if the session's allowlist lets it through.
       *
       * @param {Buffer} apdu - The command APDU.
       *
       * @returns {Promise<Buffer>} The card's response.
       */
      const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
        assertAllowedApdu(apdu, access.allowlist);
        return card.transmit(apdu);
      };
      return work(transmit);
    },
  };
}
