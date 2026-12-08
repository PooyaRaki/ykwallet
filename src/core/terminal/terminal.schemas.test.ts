import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { listChoiceSchema } from '#src/core/terminal/terminal.schemas.ts';

describe('listChoiceSchema', () => {
  const choices = faker.helpers.uniqueArray(() => faker.lorem.word(), faker.number.int({ min: 2, max: 9 }));
  const schema = listChoiceSchema(choices);

  it('maps a number from 1 to the count to that choice', () => {
    const choice = faker.helpers.arrayElement(choices);
    expect(schema.parse(String(choices.indexOf(choice) + 1))).toBe(choice);
  });

  it.each(['0', '01', '-1', '1.0', ' 1', ''])('refuses %p', (answer) => {
    expect(schema.safeParse(answer).success).toBe(false);
  });

  it('refuses a number past the last choice', () => {
    const result = schema.safeParse(String(choices.length + faker.number.int({ min: 1, max: 99 })));
    expect(result.error?.issues[0]?.message).toBe(`must be a number from 1 to ${choices.length}`);
  });
});
