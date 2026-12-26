import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';

/** A guarded run: how it ended, what was shown, and the fakes. */
export interface GuardRun {
  readonly exitCode: number;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly signals: FakeSignals;
  readonly contexts: FakeContext[];
}

/** What a guarded run starts from, besides the command. */
export interface GuardRunOptions {
  /** Readers per connection: discovery, the session, then one per reset. The last set repeats. */
  readonly readerSets: FakeReader[][];
  /** What the person types, one entry per prompt. */
  readonly typed?: readonly string[];
  /** The words after the command's path. */
  readonly args?: readonly string[];
  readonly terminal?: FakeTerminal;
  /** The configuration files on the disk; none by default. */
  readonly files?: FakeConfig;
}
