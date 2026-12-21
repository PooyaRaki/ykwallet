// The flow of `ykwallet update`: what is installed, what npm offers, the question, the install. No stdout here.
import { join } from 'node:path';
import { writeLine } from '#src/core/terminal/painter.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { Release } from '#src/modules/update/update.types.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import type { TextOutput } from '#src/core/terminal/terminal.types.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import { withRawTerminal } from '#src/core/terminal/command-runner.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { installedVersionSchema } from '#src/modules/update/update.schemas.ts';
import { formatVersion, isVersionOlderThan } from '#src/shared/version/version.ts';
import { isNewerRelease, fetchLatestRelease } from '#src/modules/update/latest-release.ts';
import type { UpdateResult, UpdateModuleDependencies } from '#src/modules/update/update.types.ts';
import {
  DAY_MS,
  VERIFY_GUIDE_URL,
  SETTLED_AFTER_DAYS,
  RELEASE_PAGE_PREFIX,
} from '#src/modules/update/update.constants.ts';

/**
 * Refuses an update this copy cannot take: a release that needs a newer Node.js, which npm would install all the same,
 * or a copy npm does not manage. Node.js comes first, so nobody is told to install a release that cannot run.
 *
 * @param {Release} release - The latest release.
 * @param {UpdateModuleDependencies} deps - npm, this copy's folder and the running Node.js.
 *
 * @throws {Error} `needsNewerNode` or `notGlobal`, or if npm does not work.
 */
async function assertUpdatable(release: Release, deps: UpdateModuleDependencies): Promise<void> {
  if (isVersionOlderThan(versionSchema.parse(deps.nodeVersion), release.minimumNode)) {
    const minimum = formatVersion(release.minimumNode);
    throw new Error(UPDATE_MESSAGES.needsNewerNode(release.version, minimum, deps.nodeVersion));
  }
  if (!(await deps.npm.isGlobalInstall(deps.packageFolder))) {
    throw new Error(UPDATE_MESSAGES.notGlobal(deps.npm.installCommand(release.version)));
  }
}

/**
 * Shows the installed version and the latest release, with a warning when the release is only days old.
 *
 * @param {string} installed - The installed version.
 * @param {Release} release - The latest release.
 * @param {number} now - The current time in milliseconds since the Unix epoch.
 * @param {TextOutput} stderr - Where the lines are written.
 */
function showRelease(installed: string, release: Release, now: number, stderr: TextOutput): void {
  const days = Math.max(0, Math.floor((now - release.publishedAt) / DAY_MS));
  for (const line of [
    UPDATE_MESSAGES.installedLine(installed),
    UPDATE_MESSAGES.latestLine(release.version, days),
    UPDATE_MESSAGES.releaseLine(`${RELEASE_PAGE_PREFIX}${release.version}`),
  ]) {
    stderr.write(`${line}\n`);
  }
  if (days < SETTLED_AFTER_DAYS) {
    writeLine(stderr, `${EMOJI.alert} ${UPDATE_MESSAGES.freshRelease}`, 'warning');
  }
}

/**
 * Asks to install a version; the default is No. The terminal is given back before this returns, so Ctrl+C reaches npm.
 *
 * @param {string} version - The version.
 * @param {UpdateModuleDependencies} deps - The terminal, stderr and the signals.
 *
 * @throws {Error} `aborted` on any answer but `y`, or if stdin is not a terminal.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function confirmInstall(version: string, deps: UpdateModuleDependencies): Promise<void> {
  const question = UPDATE_MESSAGES.installQuestion(version);
  const isConfirmed = await withRawTerminal(deps, ({ terminal }) =>
    isAnsweredYes(question, false, { terminal, stderr: deps.stderr }),
  );
  if (!isConfirmed) {
    throw new Error(UPDATE_MESSAGES.aborted);
  }
}

/**
 * Reads the version this copy's folder holds now, which an update has replaced.
 *
 * @param {UpdateModuleDependencies} deps - This copy's folder, and reads the file.
 *
 * @returns {Promise<string | undefined>} The version, or `undefined` when `package.json` cannot be read.
 */
async function versionOnDisk(deps: UpdateModuleDependencies): Promise<string | undefined> {
  try {
    const manifest: unknown = JSON.parse(await deps.readText(join(deps.packageFolder, 'package.json')));
    return installedVersionSchema.parse(manifest);
  } catch {
    return undefined;
  }
}

/**
 * Installs a version, checks it is there, and says how to verify it.
 *
 * @param {string} version - The version.
 * @param {UpdateModuleDependencies} deps - npm, this copy's folder and stderr.
 *
 * @throws {Error} If npm fails, or `notInstalled` when this copy's folder holds another version afterwards.
 */
async function installRelease(version: string, deps: UpdateModuleDependencies): Promise<void> {
  await deps.npm.installGlobal(version);
  if ((await versionOnDisk(deps)) !== version) {
    throw new Error(UPDATE_MESSAGES.notInstalled(version));
  }
  deps.stderr.write(`${UPDATE_MESSAGES.verifyHint(VERIFY_GUIDE_URL)}\n`);
}

/**
 * Updates the global install of ykwallet. The flow:
 *
 * 1. Look up the latest release on the npm registry, and stop when it is not newer.
 * 2. Refuse a release that needs a newer Node.js, and a copy npm does not manage.
 * 3. Show the release and ask to install it.
 * 4. Have npm install exactly that version, then check it is there.
 *
 * @param {UpdateModuleDependencies} deps - The streams, signals and clock, the network, npm, and this copy's folder,
 * `package.json` and Node.js.
 *
 * @returns {Promise<UpdateResult>} The version before and the version now.
 * @throws {Error} If a step refuses or fails.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D at the question.
 */
export async function updateToLatest(deps: UpdateModuleDependencies): Promise<UpdateResult> {
  const installed = parseWith(installedVersionSchema, deps.packageJson, UPDATE_MESSAGES.manifestContext);
  const release = await fetchLatestRelease(deps.http);
  if (!isNewerRelease(release.version, installed)) {
    return { installed, current: installed };
  }
  await assertUpdatable(release, deps);
  showRelease(installed, release, deps.now(), deps.stderr);
  await confirmInstall(release.version, deps);
  await installRelease(release.version, deps);
  return { installed, current: release.version };
}
