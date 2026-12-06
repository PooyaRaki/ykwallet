import { expect, describe, test as it } from 'vitest';
import { catalogTexts } from '#src/testing/catalog-texts.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import { CARD_RESET_MESSAGES } from '#src/features/setup/card-reset.messages.ts';

describe('SETUP_MESSAGES', () => {
  it('names the command yksafe setup in the usage line', () => {
    expect(SETUP_MESSAGES.usage).toBe('Usage: yksafe setup');
  });

  it('starts the help with the usage line and says it writes to the card', () => {
    expect(SETUP_MESSAGES.help).toStartWith(SETUP_MESSAGES.usage);
    expect(SETUP_MESSAGES.help).toContain('writes to the');
    expect(SETUP_MESSAGES.help).toContain('--help');
  });

  it.each([
    ['SETUP_MESSAGES', SETUP_MESSAGES],
    ['CARD_RESET_MESSAGES', CARD_RESET_MESSAGES],
  ])('never tells the user to run a yarn script (%s)', (_name, catalog) => {
    for (const text of catalogTexts(catalog)) {
      expect(text).not.toContain('yarn ');
    }
  });
});
