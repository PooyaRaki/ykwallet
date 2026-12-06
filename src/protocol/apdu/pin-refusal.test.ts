import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { isPinRefusal } from '#src/protocol/apdu/pin-refusal.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';

describe('isPinRefusal', () => {
  it('accepts a 63Cx wrong-PIN status with any count', () => {
    const statusWord = 0x63_c0 | faker.number.int({ min: 0, max: 15 });
    expect(isPinRefusal(new ApduStatusError(faker.lorem.words(), statusWord))).toBe(true);
  });

  it('accepts the 6983 blocked status', () => {
    expect(isPinRefusal(new ApduStatusError(faker.lorem.words(), 0x69_83))).toBe(true);
  });

  it.each([0x6a_80, 0x69_82, 0x63_00, 0x90_00])('refuses the status %s', (statusWord) => {
    expect(isPinRefusal(new ApduStatusError(faker.lorem.words(), statusWord))).toBe(false);
  });

  it('refuses an error that is not a status error', () => {
    expect(isPinRefusal(new Error(faker.lorem.words()))).toBe(false);
  });
});
