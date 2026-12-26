import type { FakeHttp } from '#src/testing/fake-http.ts';
import type { FakeOutput } from '#src/testing/fake-output.ts';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { HttpFetch } from '#src/shared/http/http.types.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { GuardModule } from '#src/core/guard/guard.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { FakeConfigOptions } from '#src/testing/fake-services.types.ts';
import type { ConfigModule, ConfigSources } from '#src/core/config/config.types.ts';

/** Fakes a test wants to control itself. */
export interface RunFakes {
  readonly signals?: FakeSignals;
  readonly terminal?: FakeTerminal;
  /** The configuration (default: no configuration file). */
  readonly config?: FakeConfigOptions;
  /** Configuration sources whose keys are on the run's own cards, as in the app, instead of {@link config}. */
  readonly configSources?: ConfigSources;
  /** The network (default: one that answers nothing). */
  readonly http?: FakeHttp;
  /** Keystrokes for the push question after a signature and any prompt it leads to (default: Enter, which is no). */
  readonly push?: readonly string[];
}

/** Fakes a test of a command that draws random bytes wants to control itself. */
export interface RandomRunFakes extends RunFakes {
  /** Source of the random bytes; faker bytes by default. */
  readonly random?: RandomBytes;
}

/** Fakes a test of the setup command wants to control itself. */
export interface SetupRunFakes extends RandomRunFakes {
  /** Whether stdout is a terminal too, not a redirect; `false` by default. */
  readonly isStdoutTty?: boolean;
}

/** What a test builds a guarded route from, as the app does: the real guards, and fakes for the rest. */
export interface GuardedApp {
  readonly guards: GuardModule;
  readonly stdout: FakeOutput;
  readonly config: ConfigModule;
  readonly http: HttpFetch;
  readonly random: RandomBytes;
}

/** How a guarded command is run. */
export interface GuardedRunSetup {
  /** Readers per PC/SC context: discovery, the session, then one per card reset. The last set repeats. */
  readonly readerSets: FakeReader[][];
  /** Keystrokes for each prompt, in order. */
  readonly typed?: readonly string[];
  readonly fakes?: RandomRunFakes;
}
