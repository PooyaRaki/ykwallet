import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import type { Release } from '#src/modules/update/update.types.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { fakeRelease, fakeRegistryAnswer } from '#src/testing/fake-release.ts';
import { isNewerRelease, fetchLatestRelease } from '#src/modules/update/latest-release.ts';

/**
 * Looks up the latest release on a registry that gives one answer.
 *
 * @param {string} body - The answer's body.
 * @param {number} [status] - Its HTTP status (default: 200).
 *
 * @returns {Promise<Release>} The release read from it.
 */
function lookUp(body: string, status = 200): Promise<Release> {
  return fetchLatestRelease(new FakeHttp([{ status, body }]).fetch);
}

/**
 * A registry answer with some top-level fields replaced.
 *
 * @param {Record<string, unknown>} fields - The fields to replace.
 *
 * @returns {string} The answer's body.
 */
function answerWith(fields: Record<string, unknown>): string {
  return JSON.stringify({ ...JSON.parse(fakeRegistryAnswer(fakeRelease())), ...fields });
}

describe('fetchLatestRelease', () => {
  it('reads the release tagged latest, among older ones, with one request to the npm registry', async () => {
    const release = fakeRelease();
    const http = new FakeHttp([{ status: 200, body: fakeRegistryAnswer(release) }]);
    expect(await fetchLatestRelease(http.fetch)).toStrictEqual(release);
    expect(http.requests.map(({ url, init }) => [init.method, url])).toStrictEqual([
      ['GET', 'https://registry.npmjs.org/ykwallet'],
    ]);
  });

  it('says ykwallet is not published for a 404', async () => {
    await expect(lookUp('{"error":"Not found"}', 404)).rejects.toThrow(UPDATE_MESSAGES.notPublished);
  });

  it('says ykwallet is not published while only the placeholder is', async () => {
    const body = answerWith({ 'dist-tags': { latest: '0.0.0' }, versions: { '0.0.0': {} } });
    await expect(lookUp(body)).rejects.toThrow(UPDATE_MESSAGES.notPublished);
  });

  it('refuses another error status and an answer that is not JSON', async () => {
    const status = faker.internet.httpStatusCode({ types: ['serverError'] });
    await expect(lookUp('', status)).rejects.toThrow(UPDATE_MESSAGES.refused(status));
    await expect(lookUp(faker.lorem.sentence())).rejects.toThrow(UPDATE_MESSAGES.notJson);
  });

  it.each(['1.2.3-beta.1', '1.2.3 & calc', 'latest', ''])('refuses %j as the latest version', async (latest) => {
    const time = { [latest]: faker.date.past().toISOString() };
    const versions = { [latest]: { engines: { node: `>=${formatVersion(fakeVersion())}` } } };
    const body = answerWith({ 'dist-tags': { latest }, time, versions });
    await expect(lookUp(body)).rejects.toThrow(UPDATE_MESSAGES.releaseContext);
  });

  it('refuses a latest version without a date, with a wrong date, or without its Node.js version', async () => {
    const latest = formatVersion(fakeVersion());
    const tags = { 'dist-tags': { latest } };
    const time = { [latest]: faker.date.past().toISOString() };
    const versions = { [latest]: { engines: { node: `>=${formatVersion(fakeVersion())}` } } };
    const bodies = [
      answerWith({ ...tags, versions, time: {} }),
      answerWith({ ...tags, versions, time: { [latest]: faker.lorem.word() } }),
      answerWith({ ...tags, time, versions: {} }),
      answerWith({ ...tags, time, versions: { [latest]: {} } }),
    ];
    for (const body of bodies) {
      await expect(lookUp(body)).rejects.toThrow(UPDATE_MESSAGES.releaseContext);
    }
    await expect(lookUp(answerWith({ ...tags, time, versions }))).resolves.toMatchObject({ version: latest });
  });
});

describe('isNewerRelease', () => {
  it.each([
    ['2.0.0', '1.9.9'],
    ['1.10.0', '1.9.9'],
    ['1.2.10', '1.2.9'],
    ['1.2.3', '1.2.3-beta.1'],
  ])('offers %s over %s', (latest, installed) => {
    expect(isNewerRelease(latest, installed)).toBe(true);
  });

  it.each([
    ['1.2.3', '1.2.3'],
    ['1.9.9', '2.0.0'],
    ['1.2.3', '1.2.4-beta.1'],
  ])('does not offer %s over %s', (latest, installed) => {
    expect(isNewerRelease(latest, installed)).toBe(false);
  });
});
