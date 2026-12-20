import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { KeySlot } from '#src/core/openpgp/openpgp.types.ts';
import { KDF_NONE } from '#src/core/openpgp/openpgp.constants.ts';
import type { SetupPlan } from '#src/modules/setup/setup.types.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { fakeBytes, fakeNewPin, fakeTimestamp } from '#src/testing/faker.ts';
import type { DerivedKey, DerivedKeys } from '#src/core/crypto/crypto.types.ts';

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
    keySource: { origin: 'seed', keys: { ethereum: fakeDerivedKey(), bitcoin: fakeDerivedKey() } },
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
 * Gives the host-made keys of a plan whose keys come from a seed.
 *
 * @param {SetupPlan} plan - A plan whose keys come from a seed (new or restored).
 *
 * @returns {DerivedKeys} The Ethereum and Bitcoin keys the plan imports.
 * @throws {Error} If the plan generates its keys on the card.
 */
export function seedKeysOf(plan: SetupPlan): DerivedKeys {
  if (plan.keySource.origin === 'card') {
    throw new Error('The plan generates its key on the card');
  }
  return plan.keySource.keys;
}

/**
 * Gives the public keys a seed plan puts on the card, by slot.
 *
 * @param {SetupPlan} plan - A plan whose keys come from a seed.
 *
 * @returns {Readonly<Record<KeySlot, Buffer>>} The Ethereum key in `signature`, the Bitcoin key in `authentication`.
 * @throws {Error} If the plan generates its keys on the card.
 */
export function plannedPublicKeys(plan: SetupPlan): Readonly<Record<KeySlot, Buffer>> {
  const keys = seedKeysOf(plan);
  return { signature: keys.ethereum.publicKey, authentication: keys.bitcoin.publicKey };
}
