// Yarn constraints: `yarn constraints` and every `yarn install` (`enableConstraintsChecks`) refuse a package.json that
// breaks a supply-chain rule, and refuse to install on a Node.js older than the one this project supports.
'use strict';

const { join } = require('node:path');
const process = require('node:process');
const { readFile } = require('node:fs/promises');

/** An exact version, `1.2.3`: no range, tag, alias, git, file, link or URL. */
const EXACT_VERSION = /^\d+\.\d+\.\d+$/u;

/** The Yarn release Corepack runs, pinned by its SHA-512 so a different download is refused. */
const PINNED_PACKAGE_MANAGER = /^yarn@\d+\.\d+\.\d+\+sha512\.[0-9a-f]{128}$/u;

/**
 * Compares two `major.minor.patch` versions.
 *
 * @param {string} left - A version, `1.2.3`.
 * @param {string} right - A version, `1.2.3`.
 *
 * @returns {number} Negative when `left` is older, 0 when equal, positive when newer.
 */
function compareVersions(left, right) {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  const index = leftParts.findIndex((part, position) => part !== rightParts[position]);
  return index === -1 ? 0 : (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
}

/**
 * Checks the workspace's own fields: the pinned package manager, the supported Node.js and the resolutions.
 *
 * @param {import('@yarnpkg/types').Yarn.Constraints.Workspace} workspace - The root workspace.
 * @param {string} nodeVersion - The Node.js version CI and releases use, from `.node-version`.
 */
function checkManifest(workspace, nodeVersion) {
  const { manifest } = workspace;
  if (!PINNED_PACKAGE_MANAGER.test(manifest.packageManager ?? '')) {
    workspace.error('packageManager must pin Yarn with its SHA-512, as `corepack use` writes it');
  }
  workspace.set('engines.node', `>=${nodeVersion}`);
  const resolutions = Object.entries(manifest.resolutions ?? {});
  for (const [name, range] of resolutions) {
    if (!EXACT_VERSION.test(range)) {
      workspace.error(`resolutions.${name} must be an exact version, not ${range}`);
    }
  }
  if (compareVersions(process.versions.node, nodeVersion) < 0) {
    workspace.error(`Node.js ${nodeVersion} or later is required, this is ${process.versions.node}`);
  }
}

module.exports = {
  /**
   * Applies every rule to the root workspace and each of its dependencies.
   *
   * @param {import('@yarnpkg/types').Yarn.Constraints.Context} context - The project Yarn reads.
   *
   * @returns {Promise<void>} Settles once every rule has run.
   */
  async constraints({ Yarn }) {
    const nodeVersion = (await readFile(join(__dirname, '.node-version'), 'utf8')).trim();
    for (const workspace of Yarn.workspaces()) {
      checkManifest(workspace, nodeVersion);
    }
    for (const dependency of Yarn.dependencies()) {
      if (!EXACT_VERSION.test(dependency.range)) {
        dependency.error(`${dependency.ident} must be an exact version, not ${dependency.range}`);
      }
    }
  },
};
