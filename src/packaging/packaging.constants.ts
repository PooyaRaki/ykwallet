/** The license file every bundled package ships. */
export const LICENSE_FILE = 'LICENSE';

/** The path of a module inside a package: the folder of the innermost package, then the rest. */
export const PACKAGE_FOLDER_PATTERN = /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+(?=\/)/u;

/** The bundled licenses, inside `dist/`. */
export const NOTICES_FILE = 'THIRD-PARTY-NOTICES.txt';

/** The list of bundled packages, inside `dist/`; scanners know a CycloneDX file by this ending. */
export const SBOM_FILE = 'sbom.cdx.json';

/** The name this package is published under. */
export const PACKAGE_NAME = 'ykwallet';

/** The line between two licenses. */
export const NOTICE_SEPARATOR: string = '-'.repeat(80);

/** Spaces per indentation level of the list of bundled packages. */
export const SBOM_INDENT = 2;
