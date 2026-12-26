import { PACKAGE_NAME } from '#src/core/npm/npm.constants.ts';
import type { BundledPackage, PackageVersion } from '#src/packaging/packaging.types.ts';
import { SBOM_INDENT, NOTICE_SEPARATOR } from '#src/packaging/packaging.constants.ts';

/**
 * Names a package version the way scanners do.
 *
 * @param {PackageVersion} listed - The package.
 *
 * @returns {string} Its package URL: `pkg:npm/%40noble/curves@2.5.0`.
 */
function packageUrl({ name, version }: PackageVersion): string {
  return `pkg:npm/${name.replaceAll('@', '%40')}@${version}`;
}

/**
 * Drops the packages listed twice, and puts them in an order that does not depend on the build.
 *
 * @param {readonly BundledPackage[]} packages - The packages; one installed in two folders comes twice.
 *
 * @returns {BundledPackage[]} Each version once, sorted by package URL.
 */
export function uniquePackages(packages: readonly BundledPackage[]): BundledPackage[] {
  const byUrl = new Map(packages.map((listed) => [packageUrl(listed), listed]));
  return [...byUrl].sort(([left], [right]) => (left < right ? -1 : 1)).map(([, listed]) => listed);
}

/**
 * Collects the licenses the bundle must carry.
 *
 * @param {readonly BundledPackage[]} packages - The bundled packages.
 *
 * @returns {string} The name, version, license and license text of each.
 */
export function thirdPartyNotices(packages: readonly BundledPackage[]): string {
  return packages
    .map(({ name, version, license, licenseText }) => `${name} ${version} (${license})\n\n${licenseText.trim()}\n`)
    .join(`\n${NOTICE_SEPARATOR}\n\n`);
}

/**
 * Lists the bundled packages for vulnerability scanners, which cannot see them in `node_modules`.
 *
 * @param {readonly BundledPackage[]} packages - The bundled packages.
 * @param {string} version - The version of ykwallet.
 *
 * @returns {string} A CycloneDX file, without a date or a serial number, so two builds give the same bytes.
 */
export function sbom(packages: readonly BundledPackage[], version: string): string {
  const purl = packageUrl({ name: PACKAGE_NAME, version });
  const components = packages.map((listed) => ({
    type: 'library',
    'bom-ref': packageUrl(listed),
    name: listed.name,
    version: listed.version,
    purl: packageUrl(listed),
    licenses: [{ license: { id: listed.license } }],
  }));
  const list = {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    version: 1,
    metadata: { component: { type: 'application', 'bom-ref': purl, name: PACKAGE_NAME, version, purl } },
    components,
  };
  return `${JSON.stringify(list, undefined, SBOM_INDENT)}\n`;
}
