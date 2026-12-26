import { faker } from '@faker-js/faker';
import { fakeBundledPackage } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import type { BundledPackage } from '#src/packaging/packaging.types.ts';
import { sbom, uniquePackages, thirdPartyNotices } from '#src/packaging/package-lists.ts';

describe('uniquePackages', () => {
  it('lists a package installed in two folders once, and sorts by name', () => {
    const first = fakeBundledPackage('a');
    const second = fakeBundledPackage('b');
    expect(uniquePackages([second, first, { ...second }])).toStrictEqual([first, second]);
  });

  it('keeps two versions of one package', () => {
    const older: BundledPackage = { ...fakeBundledPackage(), version: '1.0.0' };
    const newer: BundledPackage = { ...older, version: '2.0.0' };
    expect(uniquePackages([newer, older])).toStrictEqual([older, newer]);
  });
});

describe('thirdPartyNotices', () => {
  it('holds the name, version, license and license text of every package', () => {
    const packages = [fakeBundledPackage(), fakeBundledPackage()];
    const notices = thirdPartyNotices(packages);
    for (const { name, version, license, licenseText } of packages) {
      expect(notices).toContain(`${name} ${version} (${license})\n\n${licenseText}\n`);
    }
  });
});

describe('sbom', () => {
  it('lists every package as a CycloneDX component of this version', () => {
    const version = faker.system.semver();
    const library = fakeBundledPackage('@noble/curves');
    const purl = `pkg:npm/%40noble/curves@${library.version}`;
    expect(JSON.parse(sbom([library], version))).toStrictEqual({
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      version: 1,
      metadata: {
        component: {
          type: 'application',
          'bom-ref': `pkg:npm/ykwallet@${version}`,
          name: 'ykwallet',
          version,
          purl: `pkg:npm/ykwallet@${version}`,
        },
      },
      components: [
        {
          type: 'library',
          'bom-ref': purl,
          name: '@noble/curves',
          version: library.version,
          purl,
          licenses: [{ license: { id: 'MIT' } }],
        },
      ],
    });
  });
});
