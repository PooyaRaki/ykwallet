import { build } from 'vite';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import process from 'node:process';
import { once } from 'node:events';
import { parseSignature } from 'viem';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { fakeHash } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { rm, mkdtemp, readFile } from 'node:fs/promises';
import packageJson from '../../package.json' with { type: 'json' };
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { pcscWorkerMessageSchema } from '#src/core/pcsc/pcsc.schemas.ts';
import { REFUSED_ARGUMENTS } from '#src/testing/refused-arguments.constants.ts';
import { SBOM_FILE, NOTICES_FILE } from '#src/packaging/packaging.constants.ts';

/** How long one build and run may take, in milliseconds; a CI runner is slow. */
const TIMEOUT_MS = 60_000;

/** Prints the signature that the bundled module `$1` completes from the hash, scalars and signer in `$2`. */
const RECOVER_SCRIPT = `const { toRecoverableSignature } = await import(process.argv[1]);
const { hash, scalars, signer } = JSON.parse(process.argv[2]);
process.stdout.write(await toRecoverableSignature(hash, scalars, signer));`;

/** Runs the command `$1` with the arguments in `$2`, then prints the names of the bundled libraries it loaded, as JSON. */
const LIBRARIES_SCRIPT = `import { registerHooks } from 'node:module';
const [node, command, ...args] = process.argv;
const libraries = [];
registerHooks({
  load(url, context, next) {
    const file = url.split('/').at(-1);
    if (file.startsWith('npm-')) libraries.push(file);
    return next(url, context);
  },
});
process.argv = [node, command, ...args];
await import(command);
process.stdout.write(JSON.stringify(libraries));`;

/** The arguments that make Node.js run {@link LIBRARIES_SCRIPT}; the command follows. */
const LIBRARIES_ARGS: readonly string[] = ['--input-type=module', '--eval', LIBRARIES_SCRIPT];

/**
 * Runs the command `$1` with the arguments in `$2`, with what it reports on stderr sent to stdout. Node.js reports code
 * that fails to load by itself, so that does not end up there.
 */
const ERRORS_SCRIPT = `const [node, command, ...args] = process.argv;
process.stderr.write = (text) => process.stdout.write(text);
process.argv = [node, command, ...args];
await import(command);`;

/**
 * Builds the package as a release does, plus the signature code as an entry of its own, into a temporary folder. No
 * `node_modules` is in reach there, so an import the bundle left out fails.
 *
 * @param {(folder: string) => Promise<void>} check - Checks the build in the folder, which is removed afterwards.
 */
async function withBundle(check: (folder: string) => Promise<void>): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'ykwallet-bundle-'));
  try {
    await build({
      configFile: 'vite.build.config.ts',
      logLevel: 'error',
      build: { outDir: folder, rolldownOptions: { input: { signature: 'src/core/crypto/signature.ts' } } },
    });
    await check(folder);
  } finally {
    await rm(folder, { recursive: true });
  }
}

/**
 * Runs Node.js.
 *
 * @param {readonly string[]} args - Its arguments.
 *
 * @returns {Promise<string>} What it printed.
 */
async function runNode(args: readonly string[]): Promise<string> {
  const { stdout } = await spawnProgram({
    command: process.execPath,
    args,
    shell: false,
    cwd: tmpdir(),
    output: 'capture',
  });
  return stdout;
}

// Runs the built code, not the sources the other tests run. CI runs it on Linux, macOS and Windows.
describe('the bundle', { timeout: TIMEOUT_MS }, () => {
  it('starts, and lists every runtime dependency and its license', async () => {
    await withBundle(async (folder) => {
      expect(await runNode([join(folder, 'bin', 'ykwallet.js'), '--version'])).toBe(`${packageJson.version}\n`);
      const list = await readFile(join(folder, SBOM_FILE), 'utf8');
      const notices = await readFile(join(folder, NOTICES_FILE), 'utf8');
      for (const [name, version] of Object.entries(packageJson.dependencies)) {
        expect(list).toContain(`"pkg:npm/${name.replaceAll('@', '%40')}@${version}"`);
        expect(notices).toContain(`${name} ${version} (`);
      }
    });
  });

  it('loads no library for the version or a help text', async () => {
    await withBundle(async (folder) => {
      const command = pathToFileURL(join(folder, 'bin', 'ykwallet.js')).href;
      const typed = [['--version'], ['--help'], ['safe', '--help'], ['safe', 'sign', '--help']];
      const outputs = await Promise.all(typed.map((args) => runNode([...LIBRARIES_ARGS, command, ...args])));
      expect(outputs.map((output) => output.split('\n').at(-1))).toStrictEqual(typed.map(() => '[]'));
    });
  });

  it('holds every command: each loads and refuses a wrong argument', async () => {
    await withBundle(async (folder) => {
      const command = pathToFileURL(join(folder, 'bin', 'ykwallet.js')).href;
      const outputs = await Promise.all(
        REFUSED_ARGUMENTS.map(([args]) => runNode(['--input-type=module', '--eval', ERRORS_SCRIPT, command, ...args])),
      );
      expect(outputs).toStrictEqual(REFUSED_ARGUMENTS.map(([, message]) => errorLine(message)));
    });
  });

  it('recovers the signer of a signature', async () => {
    const account = privateKeyToAccount(generatePrivateKey());
    const hash = fakeHash();
    const signature = await account.sign({ hash });
    const { r, s } = parseSignature(signature);
    const request = JSON.stringify({ hash, scalars: { r: r.slice(2), s: s.slice(2) }, signer: account.address });
    await withBundle(async (folder) => {
      const entry = pathToFileURL(join(folder, 'signature.js')).href;
      expect(await runNode(['--input-type=module', '--eval', RECOVER_SCRIPT, entry, request])).toBe(signature);
    });
  });

  it('runs the PC/SC worker until it is shut down', async () => {
    await withBundle(async (folder) => {
      const wake = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
      const worker = new Worker(join(folder, 'pcsc-worker.js'), { workerData: { wake } });
      const messages: unknown[] = [];
      worker.on('message', (message: unknown): void => {
        messages.push(message);
      });
      worker.postMessage({ type: 'shutdown' });
      expect(await once(worker, 'exit')).toStrictEqual([0]);
      expect(messages.every((message) => pcscWorkerMessageSchema.safeParse(message).success)).toBe(true);
    });
  });
});
