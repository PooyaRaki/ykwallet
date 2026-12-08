import { secp256k1 } from '@noble/curves/secp256k1.js';
import { KDF_NONE } from '#src/core/openpgp/openpgp.constants.ts';
import type { DerivedKey } from '#src/core/crypto/crypto.types.ts';
import type { SetupPlan } from '#src/modules/setup/setup.types.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { fakeBytes, fakeNewPin, fakeTimestamp } from '#src/testing/faker.ts';

/**
 * A random signing key, sealed as setup derives it.
 *
 * @returns {DerivedKey} The sealed private key and its public key; the caller destroys the key.
 */
export function fakeDerivedKey(): DerivedKey {
  const privateKey = fakeBytes(32);
  const publicKey = Buffer.from(secp256k1.getPublicKey(privateKey, false));
  return { key: SealedSecret.seal(privateKey, fakeBytes), publicKey };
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
 * A setup plan that turns every setting on and sets both new PINs.
 *
 * @param {Buffer} adminPin - The admin PIN on the card.
 *
 * @returns {SetupPlan} The plan, with random new PINs, key and creation time.
 */
export function fullSetupPlan(adminPin: Buffer): SetupPlan {
  return fakeSetupPlan(adminPin, {
    settings: { enableKdf: true, setTouchFixed: true, setPinOnce: true },
    pins: { adminPin, newAdminPin: Buffer.from(fakeNewPin('admin')), newUserPin: Buffer.from(fakeNewPin('user')) },
  });
}

/**
 * Gives the host-made key of a plan whose key comes from a seed.
 *
 * @param {SetupPlan} plan - A plan whose key comes from a seed (new or restored).
 *
 * @returns {DerivedKey} The key the plan imports.
 * @throws {Error} If the plan generates its key on the card.
 */
export function seedKeyOf(plan: SetupPlan): DerivedKey {
  if (plan.keySource.origin === 'card') {
    throw new Error('The plan generates its key on the card');
  }
  return plan.keySource.key;
}
