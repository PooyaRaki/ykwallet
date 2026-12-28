import type { Hex } from 'viem';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { RouteGuard, RouteGuardFor } from '#src/core/router/router.types.ts';
import type { PromptIo, CommandIo, TerminalIo } from '#src/core/terminal/terminal.types.ts';
import type {
  OpenCard,
  YubiKeyModule,
  IdentifiedCard,
  ChoosableYubiKey,
  DiscoveredYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';
import type {
  Wallet,
  SignerChoice,
  AddressWallet,
  BitcoinWallet,
  BlockedWallet,
  SigningWallet,
} from '#src/core/wallet/wallet.types.ts';

/** What the guard module is built from: the process streams and signals, the YubiKey module and the settings. */
export interface GuardModuleDependencies extends CommandIo {
  /** Finds, chooses, opens and unlocks YubiKeys. */
  readonly yubiKey: YubiKeyModule;
  /** The settings of each card, given to a command as its wallet's. */
  readonly config: ConfigModule;
}

/** What the wallets are built from, besides the card. */
export type WalletDependencies = Pick<GuardModuleDependencies, 'config' | 'yubiKey'>;

/** The PIN guards: a route takes the one whose wallet its command needs. */
export interface GuardModule {
  /** Any YubiKey, for a command that only reads or changes the settings. */
  readonly card: RouteGuard<Wallet>;
  /** A YubiKey with an Ethereum key, a Bitcoin key or both, for the proof of their addresses. */
  readonly proof: RouteGuard<AddressWallet>;
  /** A YubiKey with an Ethereum key, picked as the command's arguments say, to sign after a review. */
  readonly signer: RouteGuardFor<SignerChoice, SigningWallet>;
  /** A YubiKey with a Bitcoin key. */
  readonly bitcoin: RouteGuard<BitcoinWallet>;
  /** A YubiKey whose user PIN is blocked: it asks for the admin PIN instead, to choose a new user PIN. */
  readonly blockedPin: RouteGuard<BlockedWallet>;
}

/** An unlocked YubiKey: the terminal, the key chosen and the session to it. */
export interface UnlockedCard<K, I extends IdentifiedCard> {
  readonly io: TerminalIo;
  readonly key: K;
  readonly card: OpenCard<I>;
}

/** The terminal and the session of an unlocked YubiKey, whatever its key. */
export type UnlockedSession = Pick<UnlockedCard<unknown, IdentifiedCard>, 'io' | 'card'>;

/** How one kind of guard finds, opens and unlocks a YubiKey, and what it gives the command. */
export interface GuardKind<K extends ChoosableYubiKey, I extends IdentifiedCard, Context> {
  /** Lists the YubiKeys the command may use. */
  readonly discover: (args: readonly string[]) => Promise<DiscoveredYubiKey<K>[]>;
  /** The only address to accept, if the arguments name one. */
  readonly signerOf?: (args: readonly string[]) => Hex | undefined;
  /** Whether two cards may hold the same key: only when the command uses neither. */
  readonly canKeyRepeat?: boolean;
  /** The error when every connected card is refused, if it is not about the card policy. */
  readonly refusedMessage?: string;
  /** Opens a session to the chosen one. */
  readonly open: (key: K) => Promise<OpenCard<I>>;
  /** Asks for the PIN that lets the command start, and has the card check it. */
  readonly unlock: (card: OpenCard<I>, io: PromptIo) => Promise<void>;
  /** Builds what the command gets. */
  readonly contextOf: (unlocked: UnlockedCard<K, I>) => Context;
}
