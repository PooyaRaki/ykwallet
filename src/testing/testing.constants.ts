import { parseAbi } from 'viem';
import type { PcscFunction } from '#src/core/pcsc/pcsc.types.ts';
import { READ_COMMANDS } from '#src/core/apdu/apdu.constants.ts';

export const LOWER_CASE_HEX_LETTER = /[a-f]/u;

export const UPPER_CASE_HEX_LETTER = /[A-F]/u;

/** What a prompt written to the screen ends with. */
export const PROMPT_END = ': ';

/** A single signature line on stdout. */
export const signatureLine = /^0x[0-9a-f]{130}\n$/u;

/** Short reader timings for tests. */
export const timing = { timeoutMs: 60 } as const;

/** Code points used by display-safety tests. */
export const CODE_POINT = {
  BEL: 0x07,
  TAB: 0x09,
  LF: 0x0a,
  CR: 0x0d,
  ESC: 0x1b,
  DEL: 0x7f,
  CSI: 0x9b,
  NBSP: 0xa0,
  UNASSIGNED: 0x03_78,
  ZERO_WIDTH_SPACE: 0x20_0b,
  LINE_SEPARATOR: 0x20_28,
  PARAGRAPH_SEPARATOR: 0x20_29,
  RIGHT_TO_LEFT_OVERRIDE: 0x20_2e,
  LONE_SURROGATE: 0xd8_00,
  PRIVATE_USE: 0xe0_00,
} as const;

/** Every printable ASCII character (space to tilde). */
export const PRINTABLE_ASCII: readonly string[] = Array.from({ length: 0x7e - 0x20 + 1 }, (_, offset) =>
  String.fromCodePoint(0x20 + offset),
);

/**
 * Headers (CLA INS P1 P2, upper-case hex) of the read-only commands (the shared `READ_COMMANDS`, CLA 00); every other
 * header setup sends writes to the card or checks a PIN.
 */
export const SETUP_READ_HEADERS: readonly string[] = READ_COMMANDS.map(({ ins, p1, p2 }) =>
  Buffer.from([0x00, ins, p1, p2]).toString('hex').toUpperCase(),
);

/** Headers (CLA INS P1 P2, upper-case hex) of the commands setup sends that write to the card or check a PIN. */
export const SETUP_WRITE_HEADER = {
  VERIFY_PW3: '00200083',
  PUT_KDF: '00DA00F9',
  RESET_PW1: '002C0281',
  CHANGE_PW3: '00240083',
  PUT_ATTRIBUTES: '00DA00C1',
  IMPORT: '00DB3FFF',
  GENERATE: '00478000',
  PUT_FINGERPRINT: '00DA00C7',
  PUT_GENERATION_TIME: '00DA00CE',
  PUT_UIF: '00DA00D6',
  PUT_PW_STATUS: '00DA00C4',
  PUT_RESETTING_CODE: '00DA00D3',
  PUT_AUTH_ATTRIBUTES: '00DA00C3',
  PUT_AUTH_FINGERPRINT: '00DA00C9',
  PUT_AUTH_GENERATION_TIME: '00DA00D0',
  PUT_AUTH_UIF: '00DA00D8',
} as const;

/** A numbered line of the seed grid, e.g. `1. legal`. */
export const SEED_GRID_LINE = /\b\d+\.\s+[a-z]+/u;

/** UIF value of a key slot whose touch policy is off, then the button feature byte (20). */
export const TOUCH_OFF_UIF: Buffer = Buffer.from([0x00, 0x20]);

/** Responses (status words) of the fake setup card. */
export const FAKE_CARD_RESPONSE = {
  OK: Buffer.from([0x90, 0x00]),
  SECURITY_NOT_SATISFIED: Buffer.from([0x69, 0x82]),
  PIN_BLOCKED: Buffer.from([0x69, 0x83]),
  WRONG_DATA: Buffer.from([0x6a, 0x80]),
  UNKNOWN_COMMAND: Buffer.from([0x6d, 0x00]),
  MEMORY_FAILURE: Buffer.from([0x65, 0x81]),
  NOT_FOUND: Buffer.from([0x6a, 0x88]),
  CONDITIONS_NOT_SATISFIED: Buffer.from([0x69, 0x85]),
  TERMINATED: Buffer.from([0x62, 0x85]),
  NO_TRY_LEFT: Buffer.from([0x63, 0xc0]),
} as const;

/** Tries a PIN of the fake setup card starts with, and gets back after a correct entry or a reset. */
export const FAKE_PIN_TRIES = 3;

/** Every PC/SC function this tool calls. */
export const PCSC_FUNCTIONS: readonly PcscFunction[] = [
  'establishContext',
  'releaseContext',
  'listReaders',
  'getStatusChange',
  'connect',
  'transmit',
  'disconnect',
];

/**
 * Rank of each layer, lowest first. A file may import from its own layer or from a layer of lower rank, never from a
 * higher one. Layers of the same rank cannot import each other: the feature modules never see one another, nor do the
 * core folders that share a rank. `app` holds the files at the root of `src/` (`main.ts`, `app.module.ts`). A new
 * folder under `src/`, `src/core/` or `src/modules/` needs a rank here before the layer test passes, and one that
 * knows the card also belongs in {@link CARD_LAYERS}.
 */
export const LAYER_RANK: ReadonlyMap<string, number> = new Map([
  ['shared', 0],
  ['core/apdu', 1],
  ['core/crypto', 1],
  ['core/pcsc', 1],
  ['core/npm', 1],
  ['core/terminal', 1],
  ['core/config', 1],
  ['core/router', 1],
  ['core/wallet', 2],
  ['core/openpgp', 2],
  ['core/card', 3],
  ['core/yubikey', 4],
  ['core/guard', 5],
  ['modules/safe/tx', 6],
  ['modules/safe/api', 7],
  ['modules/btc/tx', 6],
  ['modules/btc/api', 7],
  ['modules/btc/address', 8],
  ['modules/btc/balance', 8],
  ['modules/btc/send', 8],
  ['modules/setup', 8],
  ['modules/address', 8],
  ['modules/config', 8],
  ['modules/help', 8],
  ['modules/version', 8],
  ['modules/update', 8],
  ['modules/completion', 8],
  ['modules/safe/fetch', 8],
  ['modules/safe/sign', 8],
  ['modules/safe/push', 8],
  ['modules/safe', 9],
  ['modules/btc', 9],
  ['cli', 10],
  ['app', 11],
  ['completion', 12],
  ['packaging', 12],
  ['testing', 13],
]);

/**
 * The folders whose subfolders are layers of their own (`core/yubikey`, `modules/setup`, `modules/safe/sign`). A file
 * directly inside a group folder below `src/` belongs to that folder's own layer (`modules/safe/safe.module.ts`).
 */
export const GROUP_FOLDERS: ReadonlySet<string> = new Set(['core', 'modules', 'modules/safe', 'modules/btc']);

/** The folder that holds a module's text, one file per language: part of the module, never a layer of its own. */
export const LOCALES_FOLDER = 'locales';

/**
 * The group folders that are modules of their own: from outside, only the public face of their own files may be
 * imported, never a file of one of their subfolders (`modules/safe/tx/` is reached only from inside `modules/safe/`).
 */
export const PRIVATE_GROUPS: ReadonlySet<string> = new Set(['modules/safe', 'modules/btc']);

/**
 * The libraries: layers of stateless functions that take their dependencies as parameters, so any higher layer may
 * import any of their files (Nest keeps such helpers in plain files, not modules). Every other layer is a module,
 * reached from outside only through its public face. The test helpers are open too: only tests import them.
 */
export const OPEN_LAYERS: ReadonlySet<string> = new Set([
  'shared',
  'core/apdu',
  'core/crypto',
  'core/terminal',
  'core/router',
  'modules/safe/api',
  'modules/safe/tx',
  'modules/btc/api',
  'modules/btc/tx',
  'core/openpgp',
  'core/card',
  'testing',
]);

/**
 * The public face of a module: its `<name>.module.ts` factory, its `<name>.route.ts` registration, and its types,
 * constants, schemas and text, which carry no logic of their own. Another layer may import only these files of a module.
 */
export const PUBLIC_FILE_PATTERN = /\.(?:module|route|types|constants|schemas|messages)\.ts$/u;

/**
 * The layers that know the card and what guards it. A command never imports them: it works with the wallet it is given
 * (`core/wallet`). Only `setup`, which sets a card up, does.
 */
export const CARD_LAYERS: ReadonlySet<string> = new Set([
  'core/apdu',
  'core/pcsc',
  'core/openpgp',
  'core/card',
  'core/yubikey',
  'core/guard',
]);

/**
 * The path in any import of a project module: after `#src/`, or a relative path to a `.ts` file as it is (the match itself, without the
 * quotes). Covers `from '...'`, `import '...'` and `import('...')`.
 */
export const SOURCE_IMPORT_PATTERN = /(?<=\b(?:from|import)\s*\(?\s*'(?:#src\/|(?=\.{1,2}\/[^']+\.ts')))[^']+(?=')/gu;

/** Like {@link SOURCE_IMPORT_PATTERN}, for the static `#src/` imports that load the module: not `import type`, nor `import()`. */
export const LOADED_IMPORT_PATTERN = /(?<=^import (?!type )[^;]*from '#src\/)[^']+(?=')/gmu;

/** Test ABI for building calldata independently of the code under test. */
export const testAbi = parseAbi([
  'function transfer(address to, uint256 amount)',
  'function approve(address spender, uint256 amount)',
  'function transferFrom(address from, address to, uint256 amount)',
  'function addOwnerWithThreshold(address owner, uint256 threshold)',
  'function removeOwner(address prevOwner, address owner, uint256 threshold)',
  'function swapOwner(address prevOwner, address oldOwner, address newOwner)',
  'function changeThreshold(uint256 threshold)',
  'function enableModule(address module)',
  'function disableModule(address prevModule, address module)',
  'function setGuard(address guard)',
  'function setModuleGuard(address moduleGuard)',
  'function setFallbackHandler(address handler)',
  'function multiSend(bytes transactions)',
]);

/** The addresses the fake hands out for exported symbols. */
export const SYMBOL_ADDRESSES: ReadonlyMap<string, bigint> = new Map([
  ['g_rgSCardT0Pci', 0x1000n],
  ['g_rgSCardT1Pci', 0x2000n],
]);

/** VERIFY PW1 in mode 81 (one signature) and in mode 82 (everything else), as the fake card records the headers. */
export const VERIFY_81 = '00200081';
export const VERIFY_82 = '00200082';

/** The NUL that ends a C string. */
export const TRAILING_NUL = /\0$/u;

/** APDU headers a key discovery sends to one card, in order: SELECT, the card info, the fingerprints, the public key. */
export const DISCOVERY_HEADERS: readonly string[] = [
  '00A40400',
  '00CA004F',
  '00F10000',
  '00CA00D6',
  '00CA00D8',
  '00CA00C4',
  '00CA00F9',
  '00CA006E',
  '00478100',
];
