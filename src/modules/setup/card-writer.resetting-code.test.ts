import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { writeSetup } from '#src/modules/setup/card-writer.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { recordingHooks } from '#src/testing/recording-hooks.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';

const { VERIFY_PW3, PUT_PW_STATUS, PUT_RESETTING_CODE }: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('writeSetup Resetting Code', () => {
  it('replaces a Resetting Code the card came with, after the new PINs', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const known = fakeBytes(32);
    const card = fakeSetupCard({ kdfDo: encoded, resettingCode: known });
    await writeSetup(card.transmit, fakeSetupPlan(card.adminPin, { kdf, hasResettingCode: true }), recordingHooks());
    expect(card.headers.slice(3, 6)).toStrictEqual([VERIFY_PW3, PUT_RESETTING_CODE, PUT_PW_STATUS]);
    expect(card.state.resettingCode).not.toStrictEqual(known);
  });

  it('leaves a card without one alone', async () => {
    const card = fakeSetupCard();
    await writeSetup(card.transmit, fakeSetupPlan(card.adminPin), recordingHooks());
    expect(card.headers).not.toContain(PUT_RESETTING_CODE);
  });

  it('stops before any key is written when the card refuses the new code', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded, resettingCode: fakeBytes(32), failOn: PUT_RESETTING_CODE });
    const plan = fakeSetupPlan(card.adminPin, { kdf, hasResettingCode: true });
    const { name } = SETUP_MESSAGES.writeStep.resettingCode;
    const failure = await resultOrError(writeSetup(card.transmit, plan, recordingHooks()));
    expect(failure).toHaveProperty('message', expect.stringContaining(name));
    expect(failure).toHaveProperty('message', expect.stringContaining(SETUP_MESSAGES.oldResettingCode));
    expect(card.state.publicKey).toBeUndefined();
  });

  it('does not mention the old code once it is replaced', async () => {
    const { kdf, encoded } = createKdfDo(fakeBytes);
    const card = fakeSetupCard({ kdfDo: encoded, resettingCode: fakeBytes(32), failOn: PUT_PW_STATUS });
    const plan = fakeSetupPlan(card.adminPin, { kdf, hasResettingCode: true });
    const failure = await resultOrError(writeSetup(card.transmit, plan, recordingHooks()));
    expect(failure).toHaveProperty('message', expect.stringContaining(SETUP_MESSAGES.writeStep.pinOnce.name));
    expect(failure).toHaveProperty('message', expect.not.stringContaining(SETUP_MESSAGES.oldResettingCode));
  });
});
