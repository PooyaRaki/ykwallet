import { faker } from '@faker-js/faker';
import { fakeMnemonic } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { mnemonicRuns } from '#src/testing/setup-run.ts';

describe('mnemonicRuns', () => {
  const mnemonic = fakeMnemonic();
  const words = mnemonic.split(' ');
  const start = faker.number.int({ min: 0, max: words.length - 3 });
  const run = words.slice(start, start + 3);

  it('finds three consecutive words across case, punctuation and line breaks', () => {
    const text = `${faker.lorem.sentence()} ${run[0]?.toUpperCase()}, ${run[1]}\n${run[2]}.`;
    expect(mnemonicRuns(text, mnemonic, 3)).toContain(run.join(' '));
  });

  it('finds nothing when the words are not consecutive', () => {
    expect(mnemonicRuns(`${run[0]} ${run[2]}`, mnemonic, 3)).toStrictEqual([]);
  });
});
