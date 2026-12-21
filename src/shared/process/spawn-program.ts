import { spawn } from 'node:child_process';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { PROCESS_MESSAGES } from '#src/shared/process/process.messages.ts';
import { STDERR_DESCRIPTOR } from '#src/shared/process/process.constants.ts';
import type { ProgramResult, ProgramRequest } from '#src/shared/process/process.types.ts';

/**
 * Runs a program as a child process and waits for it to end.
 *
 * @param {ProgramRequest} request - The program, its arguments and folder, and what happens to its output.
 *
 * @returns {Promise<ProgramResult>} The exit code and the captured stdout.
 * @throws {Error} If the program cannot be started, such as when it does not exist.
 */
export function spawnProgram(request: ProgramRequest): Promise<ProgramResult> {
  const { promise, resolve, reject } = Promise.withResolvers<ProgramResult>();
  const child = spawn(request.command, request.args, {
    cwd: request.cwd,
    shell: request.shell,
    stdio: ['ignore', request.output === 'capture' ? 'pipe' : STDERR_DESCRIPTOR, STDERR_DESCRIPTOR],
  });
  const chunks: Buffer[] = [];
  child.stdout?.on('data', (chunk: Buffer): void => {
    chunks.push(chunk);
  });
  child.on('error', (error) =>
    reject(new Error(PROCESS_MESSAGES.notStarted(request.command, errorMessage(error)), { cause: error })),
  );
  child.on('close', (code) => resolve({ exitCode: code ?? 1, stdout: Buffer.concat(chunks).toString('utf8') }));
  return promise;
}
