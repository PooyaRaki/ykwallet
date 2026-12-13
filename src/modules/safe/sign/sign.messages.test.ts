import { expect, describe, test as it } from 'vitest';
import { catalogTexts } from '#src/testing/catalog-texts.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';

describe('SIGN_MESSAGES', () => {
  it('names the command ykwallet safe sign in the usage line', () => {
    expect(SIGN_MESSAGES.usage).toStartWith('Usage: ykwallet safe sign ');
  });

  it('starts the help with the usage line and lists every option', () => {
    expect(SIGN_MESSAGES.help).toStartWith(SIGN_MESSAGES.usage);
    expect(SIGN_MESSAGES.help).toContain('--signer');
    expect(SIGN_MESSAGES.help).toContain('--i-accept-old-firmware');
    expect(SIGN_MESSAGES.help).toContain('--help');
  });

  it('never tells the user to run a yarn script', () => {
    for (const text of catalogTexts(SIGN_MESSAGES)) {
      expect(text).not.toContain('yarn ');
    }
  });
});
