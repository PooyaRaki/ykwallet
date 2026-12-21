import type { HttpFetch } from '#src/shared/http/http.types.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { Release } from '#src/modules/update/update.types.ts';
import { sendHttpRequest } from '#src/shared/http/http-request.ts';
import { isVersionOlderThan } from '#src/shared/version/version.ts';
import { versionSchema } from '#src/shared/version/version.schemas.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { placeholderSchema, latestReleaseSchema } from '#src/modules/update/update.schemas.ts';
import { PACKAGE_URL, NOT_FOUND_STATUS, REGISTRY_HEADERS } from '#src/modules/update/update.constants.ts';

/**
 * Parses the registry's answer as JSON.
 *
 * @param {string} text - The answer's body.
 *
 * @returns {unknown} The parsed answer, still untrusted.
 * @throws {Error} If it is not JSON.
 */
function parseAnswer(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(UPDATE_MESSAGES.notJson, { cause: error });
  }
}

/**
 * Looks up the release tagged `latest` on the npm registry.
 *
 * @param {HttpFetch} http - Sends the request.
 *
 * @returns {Promise<Release>} The release.
 * @throws {Error} If the registry cannot be reached, has no release of the package, answers with an error, or describes a
 * release without a plain version, a date or a Node.js version.
 */
export async function fetchLatestRelease(http: HttpFetch): Promise<Release> {
  const response = await sendHttpRequest(http, { url: PACKAGE_URL, method: 'GET', headers: REGISTRY_HEADERS });
  if (response.status === NOT_FOUND_STATUS) {
    throw new Error(UPDATE_MESSAGES.notPublished);
  }
  if (!response.ok) {
    throw new Error(UPDATE_MESSAGES.refused(response.status));
  }
  const answer = parseAnswer(response.text);
  if (placeholderSchema.safeParse(answer).success) {
    throw new Error(UPDATE_MESSAGES.notPublished);
  }
  return parseWith(latestReleaseSchema, answer, UPDATE_MESSAGES.releaseContext);
}

/**
 * Tells whether the latest release comes after the installed version. A release comes after its own pre-releases.
 *
 * @param {string} latest - The latest release, a plain `major.minor.patch`.
 * @param {string} installed - The installed version, maybe a pre-release.
 *
 * @returns {boolean} `true` when the latest release is newer.
 * @throws {Error} If either is not a version.
 */
export function isNewerRelease(latest: string, installed: string): boolean {
  const release = versionSchema.parse(latest);
  const current = versionSchema.parse(installed);
  return isVersionOlderThan(current, release) || (!isVersionOlderThan(release, current) && installed !== latest);
}
