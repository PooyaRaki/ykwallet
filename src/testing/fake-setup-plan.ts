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
    keySource: { origin: 'seed', key: fakeDerivedKey() },
    createdAt: fakeTimestamp(),
    random: fakeBytes,
    ...overrides,
  };
}

/**
 * Gives the host-made key of a plan whose key comes from a seed.
 *
 * @param {SetupPlan} plan - A plan with a `seed` key source.
 *
 * @returns {DerivedKey} The key the plan imports.
 * @throws {Error} If the plan generates its key on the card.
 */
export function seedKeyOf(plan: SetupPlan): DerivedKey {
  if (plan.keySource.origin !== 'seed') {
    throw new Error('The plan generates its key on the card');
  }
  return plan.keySource.key;
}
