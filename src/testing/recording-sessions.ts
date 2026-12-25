import type { AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type {
  SessionWork,
  SessionAccess,
  YubiKeyModule,
  BitcoinYubiKey,
  AvailableYubiKey,
  ChoosableYubiKey,
  VerifiedCardWork,
  SelectableYubiKey,
  VerifiedSessionWork,
  VerifiedBitcoinSessionWork,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Wraps a YubiKey module so a test can check which commands each session was allowed to send. The sessions themselves
 * are the module's own.
 *
 * @param {YubiKeyModule} yubiKey - The module to wrap.
 *
 * @returns {{ yubiKey: YubiKeyModule; allowlists: (readonly AllowedCommand[])[] }} The wrapped module, and the
 * allowlist of every session opened through it so far, in order.
 */
export function recordingSessions(yubiKey: YubiKeyModule): {
  yubiKey: YubiKeyModule;
  allowlists: (readonly AllowedCommand[])[];
} {
  const allowlists: (readonly AllowedCommand[])[] = [];
  const recording: YubiKeyModule = {
    ...yubiKey,
    withSession: <T>(key: ChoosableYubiKey, access: SessionAccess, work: SessionWork<T>): Promise<T> => {
      allowlists.push(access.allowlist);
      return yubiKey.withSession(key, access, work);
    },
    withVerifiedCard: <T>(key: SelectableYubiKey, access: SessionAccess, work: VerifiedCardWork<T>): Promise<T> => {
      allowlists.push(access.allowlist);
      return yubiKey.withVerifiedCard(key, access, work);
    },
    withVerifiedSession: <T>(
      key: AvailableYubiKey,
      access: SessionAccess,
      work: VerifiedSessionWork<T>,
    ): Promise<T> => {
      allowlists.push(access.allowlist);
      return yubiKey.withVerifiedSession(key, access, work);
    },
    withVerifiedBitcoinSession: <T>(
      key: BitcoinYubiKey,
      access: SessionAccess,
      work: VerifiedBitcoinSessionWork<T>,
    ): Promise<T> => {
      allowlists.push(access.allowlist);
      return yubiKey.withVerifiedBitcoinSession(key, access, work);
    },
  };
  return { yubiKey: recording, allowlists };
}
