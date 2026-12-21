/** One program to run and wait for. It gets no input. */
export interface ProgramRequest {
  /** The program's name or path; with `shell`, the whole command line. */
  readonly command: string;
  readonly args: readonly string[];
  /** Whether a shell runs the command, which then must hold only trusted text. */
  readonly shell: boolean;
  /** The folder it runs in. */
  readonly cwd: string;
  /** `capture` returns its stdout; `show` sends its stdout and stderr to this process's stderr. */
  readonly output: 'capture' | 'show';
}

/** How a program ended. */
export interface ProgramResult {
  /** The exit code; 1 when a signal ended it. */
  readonly exitCode: number;
  /** What it printed on stdout, when captured; otherwise empty. */
  readonly stdout: string;
}

/** Runs a program and waits for it (a child process in production, a fake in tests). */
export type RunProgram = (request: ProgramRequest) => Promise<ProgramResult>;
