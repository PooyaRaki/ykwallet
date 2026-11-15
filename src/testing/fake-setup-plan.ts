import { secp256k1 } from '@noble/curves/secp256k1';
import { publicKeyToAddress } from 'viem/accounts';
import { KDF_NONE } from '#src/openpgp/card.constants.ts';
import { SealedSecret } from '#src/secrets/sealed-secret.ts';
import { fakeBytes, fakeTimestamp } from '#src/testing/faker.ts';
import { bufferToHex } from '#src/utils/encoding/hex.ts';
import type { DerivedKey, SetupPlan } from '#src/types/setup.types.ts';

/**
 * A random signing key, sealed as setup derives it.
 *
 * @returns {DerivedKey} The sealed private key, its public key and address; the caller destroys the key.
 */
export function fakeDerivedKey(): DerivedKey {
  const privateKey = fakeBytes(32);
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  return {
    key: SealedSecret.seal(privateKey, fakeBytes),
    publicKey,
    address: publicKeyToAddress(bufferToHex(publicKey)),
  };
}

/**
 * A setup plan for a card without KDF that switches nothing on and keeps both PINs.
 *
 * @param {Buffer} adminPin - The admin PIN on the card.
 * @param {Partial<SetupPlan>} [overrides] - Fields to replace.
 *
 * @returns {SetupPlan} The plan, with a random key and creation time.
 */
export function fakeSetupPlan(adminPin: Buffer, overrides: Partial<SetupPlan> = {}): SetupPlan {
  return {
    settings: { enableKdf: false, setTouchFixed: false, setPinOnce: false },
    pins: { adminPin, newAdminPin: undefined, newUserPin: undefined },
    kdf: KDF_NONE,
    signingKey: fakeDerivedKey(),
    createdAt: fakeTimestamp(),
    random: fakeBytes,
    ...overrides,
  };
}
