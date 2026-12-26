import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { faker } from '@faker-js/faker';
import { glob } from 'node:fs/promises';
import { expect, describe, test as it } from 'vitest';
import { suggestions } from '#src/testing/shell-completion.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import { completionScript } from '#src/completion/completion-script.ts';
import { fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

describe.each(Object.values(SHELL))('completionScript in %s', (shell) => {
  it('follows any route tree, however deep', async () => {
    const [group, subgroup, command] = [fakeWord(), fakeWord(), fakeWord()];
    const words = [fakeWord(), fakeWord()];
    const inner = fakeCommandRoute({ names: [command], words: [[], words] });
    const script = await completionScript(shell, [fakeGroupRoute([fakeGroupRoute([inner], [subgroup])], [group])]);
    const line = ['ykwallet', group, subgroup, command, fakeWord(), ''];
    expect(await suggestions(shell, script, line)).toStrictEqual(words);
  });

  it('never runs what a summary holds', async () => {
    const name = fakeWord();
    const mark = faker.string.uuid();
    const file = join(tmpdir(), mark);
    const summary = `${fakeWord()}'; touch ${file}; ' $(touch ${file}) \`touch ${file}\` "$HOME" \\n: ${fakeWord()}`;
    const script = await completionScript(shell, [fakeCommandRoute({ names: [name], summary })]);
    const expected = shell === SHELL.ZSH ? `${name}:${summary}` : name;
    expect(await suggestions(shell, script, ['ykwallet', ''])).toStrictEqual([expected]);
    expect(await Array.fromAsync(glob(mark, { cwd: tmpdir() }))).toStrictEqual([]);
  });
});
