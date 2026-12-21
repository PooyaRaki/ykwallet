import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { recordingHooks } from '#src/testing/recording-hooks.ts';
import type { KeySource } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { computeFingerprint } from '#src/core/openpgp/fingerprint.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { SECP256K1_ATTRIBUTES } from '#src/core/openpgp/openpgp.constants.ts';
import { seedKeysOf, fakeSetupPlan, fullSetupPlan, plannedPublicKeys } from '#src/testing/fake-setup-plan.ts';

const {
  IMPORT,
  VERIFY_PW3,
  PUT_ATTRIBUTES,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_AUTH_ATTRIBUTES,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('writeSetup authentication slot', () => {
  it('with nothing chosen, writes only both keys, their fingerprints and times (no touch policy, no PIN policy)', async () => {
    const card = fakeSetupCard();
    await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    expect(card.headers).toStrictEqual([
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      IMPORT,
      IMPORT,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_AUTH_FINGERPRINT,
      PUT_AUTH_GENERATION_TIME,
    ]);
    expect(card.state.uif).toStrictEqual(hexBytes('00 20'));
    expect(card.state.authUif).toStrictEqual(hexBytes('00 20'));
  });

  it('imports the bitcoin key into the authentication slot', async () => {
    const card = fakeSetupCard();
    const plan = fakeSetupPlan(card.adminPin);
    await writeSetup(card.transmit, plan, recordingHooks());
    expect(card.state.authAttributes).toStrictEqual(SECP256K1_ATTRIBUTES);
    expect(card.state.authPublicKey).toStrictEqual(seedKeysOf(plan).bitcoin.publicKey);
    expect(card.state.publicKey).toStrictEqual(seedKeysOf(plan).ethereum.publicKey);
  });

  it('writes C9, D0 and D8 for the authentication slot', async () => {
    const card = fakeSetupCard();
    const plan = fullSetupPlan(card.adminPin);
    await writeSetup(card.transmit, plan, recordingHooks());
    const { bitcoin } = seedKeysOf(plan);
    expect(card.state.authFingerprint).toStrictEqual(computeFingerprint(bitcoin.publicKey, plan.createdAt));
    expect(card.state.authGenerationTime).toStrictEqual(card.state.generationTime);
    expect(card.state.authUif).toStrictEqual(hexBytes('02 20'));
  });

  it('retries the whole key step when the auth import fails once', async () => {
    const card = fakeSetupCard({ failOn: IMPORT, failAfter: 1, failTimes: 1 });
    const plan = fakeSetupPlan(card.adminPin);
    const hooks = recordingHooks();
    const outcome = await writeSetup(card.transmit, plan, hooks);
    expect(outcome).toStrictEqual({ publicKeys: plannedPublicKeys(plan), failedStep: undefined });
    expect(hooks.lines.filter((line) => line === SETUP_MESSAGES.writeStep.keyImport.progress)).toHaveLength(2);
    expect(card.headers.filter((sent) => sent === PUT_ATTRIBUTES)).toHaveLength(2);
    expect(card.headers.filter((sent) => sent === IMPORT)).toHaveLength(4);
  });
});

describe('writeSetup with only the ethereum key written', () => {
  it('says the ethereum key may be on the card when every bitcoin import fails after it', async () => {
    const card = fakeSetupCard({ failOn: IMPORT, failAfter: 1 });
    const plan = fakeSetupPlan(card.adminPin);
    const error = await resultOrError(writeSetup(card.transmit, plan, recordingHooks()));
    expect(error).toHaveProperty('message', SETUP_MESSAGES.keyPartlyWritten.seed);
    expect(card.state.publicKey).toStrictEqual(seedKeysOf(plan).ethereum.publicKey);
    expect(card.state.authPublicKey).toBeUndefined();
  });

  it('says to keep a restored phrase when only the ethereum key was written', async () => {
    const card = fakeSetupCard({ failOn: IMPORT, failAfter: 1 });
    const plan = fakeSetupPlan(card.adminPin);
    const keySource: KeySource = { origin: 'restore', keys: seedKeysOf(plan) };
    const error = await resultOrError(writeSetup(card.transmit, { ...plan, keySource }, recordingHooks()));
    expect(error).toHaveProperty('message', SETUP_MESSAGES.keyPartlyWritten.restore);
  });
});
