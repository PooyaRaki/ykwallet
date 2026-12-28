// What a command gets from an unlocked YubiKey: the wallet facade over the open card.
import type { Hex } from 'viem';
import { warnAboutOldFirmware } from '#src/core/guard/old-firmware.ts';
import type { AppConfig, ConfigChange } from '#src/core/config/config.types.ts';
import type { KeyIdentity, AddressIdentity, BitcoinKeyIdentity } from '#src/core/card/card.types.ts';
import type { UnlockedCard, UnlockedSession, WalletDependencies } from '#src/core/guard/guard.types.ts';
import type { PinUse, AddressYubiKey, BitcoinYubiKey, AvailableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type {
  Wallet,
  MissingKey,
  AddressWallet,
  BitcoinWallet,
  BlockedWallet,
  SigningWallet,
  ProvableBitcoinKey,
  ProvableEthereumKey,
} from '#src/core/wallet/wallet.types.ts';

/**
 * Has the user review something with the card locked, then unlocks it again with a second PIN.
 *
 * @param {WalletDependencies} deps - The YubiKey module.
 * @param {UnlockedSession} unlocked - The terminal and the session.
 * @param {PinUse} use - What the second PIN unlocks.
 * @param {() => Promise<void>} review - Throws to stop before the PIN.
 *
 * @throws {Error} If the review stops, the card changed, or the PIN is refused.
 */
async function reviewAndUnlock(
  { yubiKey }: WalletDependencies,
  { io, card }: UnlockedSession,
  use: PinUse,
  review: () => Promise<void>,
): Promise<void> {
  await card.reset();
  await review();
  // The card could be taken out during the review: no PIN is asked for one that is gone or another one.
  await card.recheck();
  await yubiKey.unlock(card, use, io);
}

/**
 * What every unlocked YubiKey gives.
 *
 * @param {WalletDependencies} deps - The YubiKey module and the settings.
 * @param {UnlockedSession} unlocked - The terminal and the session.
 *
 * @returns {Wallet} The terminal, and the settings kept with this card.
 */
export function walletOf({ yubiKey, config }: WalletDependencies, { io, card }: UnlockedSession): Wallet {
  const slot = yubiKey.configSlot(card, io);
  return {
    io,
    settings: {
      load: (): Promise<AppConfig> => config.load(slot),
      update: (change: ConfigChange): Promise<AppConfig> => config.update(change, slot),
      setApiKey: (apiKey: string): Promise<void> => config.setApiKey(apiKey, slot),
    },
  };
}

/**
 * What a YubiKey with a blocked user PIN gives, once its admin PIN was accepted.
 *
 * @param {WalletDependencies} deps - The YubiKey module.
 * @param {UnlockedSession} unlocked - The terminal and the session.
 *
 * @returns {BlockedWallet} The choice of a new user PIN.
 */
export function blockedWalletOf({ yubiKey }: WalletDependencies, { io, card }: UnlockedSession): BlockedWallet {
  return { chooseNewPin: (): Promise<void> => yubiKey.replaceUserPin(card, io) };
}

/**
 * The Ethereum key of an unlocked card, and its proof.
 *
 * @param {WalletDependencies} deps - The YubiKey module.
 * @param {UnlockedCard<AddressYubiKey, AddressIdentity>} unlocked - The terminal and the session.
 *
 * @returns {ProvableEthereumKey | MissingKey} The key and its proof, or why there is none to prove.
 */
function ethereumKeyOf(
  { yubiKey }: WalletDependencies,
  { io, card }: UnlockedCard<AddressYubiKey, AddressIdentity>,
): ProvableEthereumKey | MissingKey {
  const { info, ethereumKey } = card.identity;
  if (!ethereumKey.available) {
    return ethereumKey;
  }
  const { address } = ethereumKey;
  return {
    available: true,
    address,
    prove: async (challenge: Hex): Promise<void> => {
      await yubiKey.signHash({ identity: { info, address }, transmitWith: card.transmitWith }, challenge, io);
    },
  };
}

/**
 * The Bitcoin key of an unlocked card, and its proof.
 *
 * @param {WalletDependencies} deps - The YubiKey module.
 * @param {UnlockedCard<AddressYubiKey, AddressIdentity>} unlocked - The terminal and the session.
 *
 * @returns {ProvableBitcoinKey | MissingKey} The key and its proof, or why there is none to prove.
 */
function bitcoinKeyOf(
  { yubiKey }: WalletDependencies,
  { io, card }: UnlockedCard<AddressYubiKey, AddressIdentity>,
): ProvableBitcoinKey | MissingKey {
  const { info, bitcoinKey } = card.identity;
  if (!bitcoinKey.available) {
    return bitcoinKey;
  }
  const { publicKey } = bitcoinKey;
  return {
    available: true,
    publicKey,
    prove: async (challenge: Buffer): Promise<void> => {
      const signingCard = { identity: { info, publicKey }, transmitWith: card.transmitWith };
      await yubiKey.signDigests(signingCard, [challenge], io);
    },
  };
}

/**
 * What a YubiKey unlocked for the proof of its addresses gives. The settings can be read, for the Bitcoin network, but
 * not changed.
 *
 * @param {WalletDependencies} deps - The YubiKey module and the settings.
 * @param {UnlockedCard<AddressYubiKey, AddressIdentity>} unlocked - The terminal and the session.
 *
 * @returns {AddressWallet} The terminal, the settings, and each key with its proof.
 */
export function addressWalletOf(
  deps: WalletDependencies,
  unlocked: UnlockedCard<AddressYubiKey, AddressIdentity>,
): AddressWallet {
  const { load } = walletOf(deps, unlocked).settings;
  return {
    io: unlocked.io,
    settings: { load },
    ethereum: ethereumKeyOf(deps, unlocked),
    bitcoin: bitcoinKeyOf(deps, unlocked),
  };
}

/**
 * What an unlocked YubiKey with an Ethereum key gives a command that signs. Each signature warns about old firmware,
 * locks the card for the review and asks for the PIN again.
 *
 * @param {WalletDependencies} deps - The YubiKey module and the settings.
 * @param {UnlockedCard<AvailableYubiKey, KeyIdentity>} unlocked - The terminal, the key and the session.
 *
 * @returns {SigningWallet} The wallet of its Ethereum key.
 */
export function signingWalletOf(
  deps: WalletDependencies,
  unlocked: UnlockedCard<AvailableYubiKey, KeyIdentity>,
): SigningWallet {
  const { io, key, card } = unlocked;
  return {
    ...walletOf(deps, unlocked),
    address: key.address,
    sign: async (hash: Hex, review: () => Promise<void>): Promise<Hex> => {
      warnAboutOldFirmware(key.firmwareVersion, io.stderr);
      // Both: the signature, and the settings, which a push after it may still change.
      await reviewAndUnlock(deps, unlocked, 'both', review);
      return await deps.yubiKey.signHash(card, hash, io);
    },
  };
}

/**
 * What an unlocked YubiKey with a Bitcoin key gives. A payment locks the card for the review and asks for the PIN again.
 *
 * @param {WalletDependencies} deps - The YubiKey module and the settings.
 * @param {UnlockedCard<BitcoinYubiKey, BitcoinKeyIdentity>} unlocked - The terminal, the key and the session.
 *
 * @returns {BitcoinWallet} The wallet of its Bitcoin key.
 */
export function bitcoinWalletOf(
  deps: WalletDependencies,
  unlocked: UnlockedCard<BitcoinYubiKey, BitcoinKeyIdentity>,
): BitcoinWallet {
  const { io, key, card } = unlocked;
  return {
    ...walletOf(deps, unlocked),
    publicKey: key.publicKey,
    sign: async (digests: readonly Buffer[], review: () => Promise<void>): Promise<Buffer[]> => {
      await reviewAndUnlock(deps, unlocked, 'other', review);
      return await deps.yubiKey.signDigests(card, digests, io);
    },
  };
}
