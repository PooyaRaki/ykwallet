import { expect, describe, test as it } from 'vitest';
import { catalogTexts } from '#src/testing/catalog-texts.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';

describe('SETUP_MESSAGES', () => {
  it('names the command ykwallet setup in the usage line', () => {
    expect(SETUP_MESSAGES.usage).toBe('Usage: ykwallet setup');
  });

  it('starts the help with the usage line and says it writes to the card', () => {
    expect(SETUP_MESSAGES.help).toStartWith(SETUP_MESSAGES.usage);
    expect(SETUP_MESSAGES.help).toContain('writes to the');
    expect(SETUP_MESSAGES.help).toContain('--help');
  });

  it('never tells the user to run a yarn script', () => {
    for (const text of catalogTexts(SETUP_MESSAGES)) {
      expect(text).not.toContain('yarn ');
    }
  });
});
