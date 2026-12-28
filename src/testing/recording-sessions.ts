import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type {
  KeyIdentity,
  SlotIdentity,
  AnyKeyIdentity,
  AddressIdentity,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';
import type {
  OpenCard,
  SessionWork,
  SessionAccess,
  YubiKeyModule,
  AddressYubiKey,
  BitcoinYubiKey,
  IdentifiedCard,
  AvailableYubiKey,
  ChoosableYubiKey,
  SelectableYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Wraps a YubiKey module so a test can check which commands its sessions were allowed to send. The sessions themselves
 * are the module's own.
 *
 * @param {YubiKeyModule} yubiKey - The module to wrap.
 *
 * @returns {{ yubiKey: YubiKeyModule; allowlists: (readonly AllowedCommand[])[] }} The wrapped module, and every
 * allowlist its sessions were used with so far, each once, in the order of first use.
 */
export function recordingSessions(yubiKey: YubiKeyModule): {
  yubiKey: YubiKeyModule;
  allowlists: (readonly AllowedCommand[])[];
} {
  const allowlists: (readonly AllowedCommand[])[] = [];
  /**
   * Remembers an allowlist, once.
   *
   * @param {readonly AllowedCommand[]} allowlist - What a session may send.
   */
  function record(allowlist: readonly AllowedCommand[]): void {
    if (!allowlists.includes(allowlist)) {
      allowlists.push(allowlist);
    }
  }
  /**
   * Records what an open session is used with.
   *
   * @param {OpenCard<I>} card - The session.
   *
   * @returns {OpenCard<I>} The same session, recording.
   */
  function recorded<I extends IdentifiedCard>(card: OpenCard<I>): OpenCard<I> {
    return {
      get identity(): I {
        return card.identity;
      },
      reset: card.reset,
      recheck: card.recheck,
      close: card.close,
      transmitWith: (allowlist: readonly AllowedCommand[]): Transmit => {
        const transmit = card.transmitWith(allowlist);
        return (apdu: Buffer): Promise<Buffer> => {
          record(allowlist);
          return transmit(apdu);
        };
      },
    };
  }
  const recording: YubiKeyModule = {
    ...yubiKey,
    withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>): Promise<T> => {
      record(access.allowlist);
      return yubiKey.withSession(key, access, work);
    },
    openCard: async (key: SelectableYubiKey): Promise<OpenCard<SlotIdentity>> => recorded(await yubiKey.openCard(key)),
    openAnyCard: async (key: ChoosableYubiKey): Promise<OpenCard<AnyKeyIdentity>> =>
      recorded(await yubiKey.openAnyCard(key)),
    openKey: async (key: AvailableYubiKey): Promise<OpenCard<KeyIdentity>> => recorded(await yubiKey.openKey(key)),
    openAddressKeys: async (key: AddressYubiKey): Promise<OpenCard<AddressIdentity>> =>
      recorded(await yubiKey.openAddressKeys(key)),
    openBitcoinKey: async (key: BitcoinYubiKey): Promise<OpenCard<BitcoinKeyIdentity>> =>
      recorded(await yubiKey.openBitcoinKey(key)),
  };
  return { yubiKey: recording, allowlists };
}
