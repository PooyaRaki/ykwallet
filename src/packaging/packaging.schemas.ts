import { z } from 'zod';
import { LICENSE_ID_PATTERN } from '#src/packaging/packaging.constants.ts';

/**
 * The fields the build reads from the `package.json` of a bundled package. The license must be one SPDX identifier,
 * the only form the SBOM writes.
 */
export const bundledManifestSchema = z.object({
  name: z.string(),
  version: z.string(),
  license: z.string().regex(LICENSE_ID_PATTERN),
});
