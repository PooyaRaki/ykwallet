import { expect, describe, test as it } from 'vitest';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';

// These pin the exact copy of each message, so the words in them are fixed rather than generated.
describe('ROUTER_MESSAGES', () => {
  it('points every flag error to the help of the command path', () => {
    const path = ['safe', 'sign'];
    expect(ROUTER_MESSAGES.missingValue('--signer', path)).toBe(
      'Option "--signer" needs a value. Run ykwallet safe sign --help.',
    );
    expect(ROUTER_MESSAGES.unexpectedValue('--yes', path)).toBe(
      'Option "--yes" takes no value. Run ykwallet safe sign --help.',
    );
    expect(ROUTER_MESSAGES.repeatedOption('--signer', path)).toBe(
      'Option "--signer" is given more than once. Run ykwallet safe sign --help.',
    );
  });

  it('points a help flag with other arguments to the help of the path typed before it', () => {
    expect(ROUTER_MESSAGES.helpAlone('--help', [])).toBe(
      'Option "--help" takes no other arguments. Run ykwallet --help.',
    );
  });
});
