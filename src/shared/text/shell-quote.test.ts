import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { shellQuote } from '#src/shared/text/shell-quote.ts';
import { spawnProgram } from '#src/shared/process/spawn-program.ts';

describe('shellQuote', () => {
  it.each(['zsh', 'bash'])('gives %s the text as written, and runs none of it', async (shell) => {
    const [before, after] = [faker.lorem.word(), faker.lorem.word()];
    const text = `${before} '$(echo no)' "\`echo no\`" \\ $HOME ; ${after}`;
    const { stdout } = await spawnProgram({
      command: shell,
      args: ['-c', `printf %s ${shellQuote(text)}`],
      shell: false,
      cwd: import.meta.dirname,
      output: 'capture',
    });
    expect(stdout).toBe(text);
  });
});
