import { faker } from '@faker-js/faker';
import { fakeVersion } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { refuseUnsupportedNode } from '#src/cli/node-support.ts';

describe('refuseUnsupportedNode', () => {
  it('lets the minimum Node.js and newer ones run, and writes nothing', () => {
    const minimum = fakeVersion();
    const current = faker.helpers.arrayElement([minimum, { ...minimum, patch: minimum.patch + 1 }]);
    const stderr = new FakeOutput();
    expect([refuseUnsupportedNode({ current, minimum }, stderr), stderr.text]).toStrictEqual([undefined, '']);
  });

  it.each(['major', 'minor', 'patch'] as const)('refuses a Node.js with an older %s, with one error line', (part) => {
    const minimum = fakeVersion();
    const current = { ...minimum, [part]: minimum[part] - 1 };
    const stderr = new FakeOutput();
    const message = CLI_MESSAGES.nodeTooOld(formatVersion(current), formatVersion(minimum));
    expect([refuseUnsupportedNode({ current, minimum }, stderr), stderr.text]).toStrictEqual([1, errorLine(message)]);
  });
});
