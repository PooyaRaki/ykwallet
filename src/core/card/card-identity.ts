import type { Hex } from 'viem';
import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { KeySlot } from '#src/core/openpgp/openpgp.types.ts';
import { ApduStatusError } from '#src/core/apdu/apdu-response.ts';
import { bitcoinPolicyRefusal } from '#src/core/card/card-policy.ts';
import { parseSlotFingerprint } from '#src/core/openpgp/card-data.ts';
import { DATA_OBJECT_TAG } from '#src/core/openpgp/openpgp.constants.ts';
import { compressPublicKey } from '#src/core/crypto/compress-public-key.ts';
import { getData, readPublicKey, selectOpenPgp } from '#src/core/openpgp/openpgp-commands.ts';
import type {
  CardInfo,
  KeyIdentity,
  SlotIdentity,
  AnyKeyIdentity,
  AddressIdentity,
  BitcoinKeyStatus,
  AuthenticationKey,
  EthereumKeyStatus,
  BitcoinKeyIdentity,
} from '#src/core/card/card.types.ts';

/**
 * Reads a slot's public key. The slot counts as empty only when no fingerprint was written AND the card refuses the
 * read with a status word: a key imported without a fingerprint is still a key.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot to read.
 * @param {Buffer} applicationRelatedData - Response of GET DATA 6E, holding the fingerprints.
 *
 * @returns {Promise<Buffer | undefined>} The 65-byte public key, or `undefined` for an empty slot.
 * @throws {Error} If the read fails while a fingerprint is set, or fails other than with a card status word.
 */
async function readSlotPublicKey(
  transmit: Transmit,
  slot: KeySlot,
  applicationRelatedData: Buffer,
): Promise<Buffer | undefined> {
  const hasNoFingerprint = parseSlotFingerprint(applicationRelatedData, slot).every((byte) => byte === 0);
  try {
    return await readPublicKey(transmit, slot);
  } catch (error) {
    if (hasNoFingerprint && error instanceof ApduStatusError) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Reads what a slot holds, whatever kind of key it is. A key the card will not return as a secp256k1 point fails the
 * read and counts as another key. Read-only; the OpenPGP application must be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot to read.
 *
 * @returns {Promise<Buffer | 'empty' | 'other'>} The 65-byte public key of a secp256k1 key, or what the slot holds.
 * @throws {Error} If GET DATA 6E fails.
 */
async function readAnySlot(transmit: Transmit, slot: KeySlot): Promise<Buffer | 'empty' | 'other'> {
  const applicationRelatedData = await getData(transmit, DATA_OBJECT_TAG.APPLICATION_RELATED);
  try {
    return (await readSlotPublicKey(transmit, slot, applicationRelatedData)) ?? 'empty';
  } catch {
    return 'other';
  }
}

/**
 * Selects OpenPGP, reads the card info and the public key of one slot. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {KeySlot} slot - The slot to read.
 *
 * @returns {Promise<{ info: CardInfo; publicKey: Buffer | undefined }>} The card info, and the slot's 65-byte public
 * key or `undefined` for an empty slot.
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
async function readCardSlot(
  transmit: Transmit,
  slot: KeySlot,
): Promise<{ info: CardInfo; publicKey: Buffer | undefined }> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const applicationRelatedData = await getData(transmit, DATA_OBJECT_TAG.APPLICATION_RELATED);
  return { info, publicKey: await readSlotPublicKey(transmit, slot, applicationRelatedData) };
}

/**
 * Reads the card and its signature slot: SELECT, card info, the fingerprints (DO 6E), then the signature public key.
 * Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<SlotIdentity>} The card info, and the signer address or `undefined` for an empty slot (an all-zero
 * fingerprint and a public key the card refuses to read).
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
export async function readSlotIdentity(transmit: Transmit): Promise<SlotIdentity> {
  const { info, publicKey } = await readCardSlot(transmit, 'signature');
  return { info, address: publicKey === undefined ? undefined : publicKeyToAddress(bufferToHex(publicKey)) };
}

/**
 * Reads the card and what its signature slot holds, a key of another kind (such as a GPG key) included. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<AnyKeyIdentity>} The card info, and what tells the signature key from others.
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
export async function readAnyKeyIdentity(transmit: Transmit): Promise<AnyKeyIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const key = await readAnySlot(transmit, 'signature');
  if (key === 'empty') {
    return { info, keyId: undefined };
  }
  if (key === 'other') {
    const applicationRelatedData = await getData(transmit, DATA_OBJECT_TAG.APPLICATION_RELATED);
    return { info, keyId: parseSlotFingerprint(applicationRelatedData, 'signature').toString('hex') };
  }
  return { info, keyId: key.toString('hex') };
}

/**
 * Reads what identifies the signing key on a card. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<KeyIdentity>} The card info and the signer address derived from the public key.
 * @throws {Error} If the card is not an OpenPGP YubiKey, returns malformed data, or its signature slot is empty.
 */
export async function readKeyIdentity(transmit: Transmit): Promise<KeyIdentity> {
  const { info, address } = await readSlotIdentity(transmit);
  if (address === undefined) {
    throw new Error(CARD_MESSAGES.emptySlot);
  }
  return { info, address };
}

/**
 * Reads the Bitcoin key from the authentication slot, whatever the card policy says of it. Read-only; the OpenPGP
 * application must be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<BitcoinKeyStatus>} The key, or that the slot is empty (`emptyBitcoinSlot`) or holds a key that is
 * not secp256k1 (`notBitcoinKey`).
 * @throws {Error} If GET DATA 6E fails.
 */
async function readBitcoinKey(transmit: Transmit): Promise<BitcoinKeyStatus> {
  const key = await readAuthenticationKey(transmit);
  if (key.kind === 'bitcoin') {
    return { available: true, publicKey: Buffer.from(compressPublicKey(key.publicKey)) };
  }
  return {
    available: false,
    reason: key.kind === 'empty' ? CARD_MESSAGES.emptyBitcoinSlot : CARD_MESSAGES.notBitcoinKey,
  };
}

/**
 * Reads what identifies the Bitcoin key on a card: SELECT, card info, the fingerprints, then the authentication
 * public key. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<BitcoinKeyIdentity>} The card info and the authentication key, 33 bytes compressed.
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data, its authentication slot is empty
 * (`emptyBitcoinSlot`), or it holds a key that is not secp256k1 (`notBitcoinKey`).
 */
export async function readBitcoinIdentity(transmit: Transmit): Promise<BitcoinKeyIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const key = await readBitcoinKey(transmit);
  if (!key.available) {
    throw new Error(key.reason);
  }
  return { info, publicKey: key.publicKey };
}

/**
 * Reads the Ethereum key from the signature slot, whatever the card policy says of it. Read-only; the OpenPGP
 * application must be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<EthereumKeyStatus>} The address of the key, or that the slot is empty (`emptySlot`) or holds a key
 * that is not secp256k1 (`notEthereumKey`).
 * @throws {Error} If GET DATA 6E fails.
 */
async function readEthereumKey(transmit: Transmit): Promise<EthereumKeyStatus> {
  const key = await readAnySlot(transmit, 'signature');
  if (Buffer.isBuffer(key)) {
    return { available: true, address: publicKeyToAddress(bufferToHex(key)) };
  }
  return { available: false, reason: key === 'empty' ? CARD_MESSAGES.emptySlot : CARD_MESSAGES.notEthereumKey };
}

/**
 * Reads what identifies both keys on a card. One of them may be missing, of another kind or, for the Bitcoin key,
 * refused by the Bitcoin card policy: that is reported with the reason. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<AddressIdentity>} The card info, and each key or why it cannot be used.
 * @throws {Error} If the card is not an OpenPGP YubiKey, returns malformed data, or has no key to use; the reason is then
 * the Ethereum key's.
 */
export async function readAddressIdentity(transmit: Transmit): Promise<AddressIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const ethereumKey = await readEthereumKey(transmit);
  const storedKey = await readBitcoinKey(transmit);
  const refusal = storedKey.available ? bitcoinPolicyRefusal(info, 'refuse') : undefined;
  const bitcoinKey: BitcoinKeyStatus = refusal === undefined ? storedKey : { available: false, reason: refusal };
  if (!(ethereumKey.available || bitcoinKey.available)) {
    throw new Error(ethereumKey.reason);
  }
  return { info, ethereumKey, bitcoinKey };
}

/**
 * The keys of a card that can be used, without the reasons for those that cannot.
 *
 * @param {AddressIdentity} identity - What the card holds.
 *
 * @returns {{ address: Hex | undefined; publicKey: Buffer | undefined }} The signer address and the 33-byte Bitcoin
 * public key, each `undefined` without a usable key.
 */
export function usableKeys({ ethereumKey, bitcoinKey }: AddressIdentity): {
  address: Hex | undefined;
  publicKey: Buffer | undefined;
} {
  return {
    address: ethereumKey.available ? ethereumKey.address : undefined,
    publicKey: bitcoinKey.available ? bitcoinKey.publicKey : undefined,
  };
}

/**
 * Reads what the authentication slot holds, so setup can name it before replacing it: nothing, a Bitcoin key, or
 * another key (such as an SSH key). A key the card will not return as a secp256k1 point fails the read and counts as
 * another key, so it is never replaced unannounced. Read-only; the OpenPGP application must be selected.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<AuthenticationKey>} What the slot holds.
 * @throws {Error} If GET DATA 6E fails.
 */
export async function readAuthenticationKey(transmit: Transmit): Promise<AuthenticationKey> {
  const key = await readAnySlot(transmit, 'authentication');
  return Buffer.isBuffer(key) ? { kind: 'bitcoin', publicKey: key } : { kind: key };
}
