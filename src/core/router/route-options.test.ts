import { faker } from '@faker-js/faker';
import { fakeWord } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { routeOptions } from '#src/core/router/route-options.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';

describe('routeOptions', () => {
  it('pairs each declared option with its summary, in the declared order', () => {
    const [valued, plain] = [fakeWord(), fakeWord()];
    const summaries = { [plain]: faker.lorem.sentence(), [valued]: faker.lorem.sentence() };
    expect(routeOptions({ [valued]: 'string', [plain]: 'boolean' }, summaries)).toStrictEqual([
      { flag: `--${valued}`, doesTakeValue: true, summary: summaries[valued] },
      { flag: `--${plain}`, doesTakeValue: false, summary: summaries[plain] },
    ]);
  });

  it('refuses an option without a summary', () => {
    const name = fakeWord();
    expect(() => routeOptions({ [name]: 'boolean' }, {})).toThrow(ROUTER_MESSAGES.noOptionSummary(`--${name}`));
  });
});
