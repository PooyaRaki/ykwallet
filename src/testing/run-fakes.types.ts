import type { FakeHttp } from '#src/testing/fake-http.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { ConfigSources } from '#src/core/config/config.types.ts';
import type { RandomBytes } from '#src/shared/secrets/secrets.types.ts';
import type { FakeConfigOptions } from '#src/testing/fake-services.types.ts';

/** Fakes a test wants to control itself. */
export interface RunFakes {
  readonly signals?: FakeSignals;
  readonly terminal?: FakeTerminal;
  /** The configuration (default: no configuration file). */
  readonly config?: FakeConfigOptions;
  /** Configuration sources read through the cards' key store, as the app does, instead of {@link config}. */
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
