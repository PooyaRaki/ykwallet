import type { RunProgram, ProgramResult, ProgramRequest } from '#src/shared/process/process.types.ts';

/** Runs no program: records each request and answers them in order from a fixed list. */
export class FakePrograms {
  /** The requests received, in order. */
  readonly requests: ProgramRequest[] = [];
  /** {@link FakePrograms.answer}, as the function a module takes. */
  readonly run: RunProgram;
  private readonly results: ProgramResult[];

  /**
   * Creates the fake with its answers.
   *
   * @param {readonly ProgramResult[]} [results] - One result per request, in order (default: none).
   */
  constructor(results: readonly ProgramResult[] = []) {
    this.results = [...results];
    this.run = (request: ProgramRequest): Promise<ProgramResult> => this.answer(request);
  }

  /**
   * Records a request and gives the next result.
   *
   * @param {ProgramRequest} request - What would run.
   *
   * @returns {Promise<ProgramResult>} The next result.
   * @throws {Error} When no result is left.
   */
  async answer(request: ProgramRequest): Promise<ProgramResult> {
    this.requests.push(request);
    const result = this.results.shift();
    if (result === undefined) {
      throw new Error(`No fake result left for ${request.command}`);
    }
    return await Promise.resolve(result);
  }
}
