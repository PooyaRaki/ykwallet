import process from 'node:process';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import type { ProgramRequest } from '#src/shared/process/process.types.ts';
import { PROCESS_MESSAGES } from '#src/shared/process/process.messages.ts';

/**
 * A request to run a script with this Node.js.
 *
 * @param {string} script - The JavaScript to run.
 * @param {Partial<ProgramRequest>} [overrides] - Fields to replace.
 *
 * @returns {ProgramRequest} The request; its output is captured by default.
 */
function nodeRequest(script: string, overrides: Partial<ProgramRequest> = {}): ProgramRequest {
  return {
    command: process.execPath,
    args: ['--eval', script],
    shell: false,
    cwd: import.meta.dirname,
    output: 'capture',
    ...overrides,
  };
}

describe('spawnProgram', () => {
  it('captures what the program prints, run in the given folder', async () => {
    const word = faker.lorem.word();
    const result = await spawnProgram(nodeRequest(`process.stdout.write('${word} é ' + process.cwd())`));
    expect(result).toStrictEqual({ exitCode: 0, stdout: `${word} é ${import.meta.dirname}` });
  });

  it('returns the exit code and captures nothing when the output is shown', async () => {
    const exitCode = faker.number.int({ min: 1, max: 100 });
    const result = await spawnProgram(nodeRequest(`process.exit(${exitCode})`, { output: 'show' }));
    expect(result).toStrictEqual({ exitCode, stdout: '' });
  });

  it('gives the program no input', async () => {
    const script = "process.stdin.on('data', () => {}).on('end', () => process.stdout.write('end'))";
    expect(await spawnProgram(nodeRequest(script))).toStrictEqual({ exitCode: 0, stdout: 'end' });
  });

  it('counts a program ended by a signal as failed', async () => {
    const result = await spawnProgram(nodeRequest("process.kill(process.pid, 'SIGKILL')"));
    expect(result.exitCode).toBe(1);
  });

  it('names a program that does not exist', async () => {
    const command = faker.string.uuid();
    const message = PROCESS_MESSAGES.notStarted(command, `spawn ${command} ENOENT`);
    await expect(spawnProgram(nodeRequest('', { command }))).rejects.toThrow(message);
  });
});
