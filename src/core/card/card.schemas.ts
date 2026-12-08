import type { FirmwareVersion } from '#src/core/card/card.types.ts';
import { bufferOfLength } from '#src/shared/encoding/encoding.schemas.ts';
import { FIRMWARE_VERSION_LENGTH } from '#src/core/card/card.constants.ts';

/** The Yubico GET VERSION response, transformed to major.minor.patch. */
export const firmwareVersionSchema = bufferOfLength(FIRMWARE_VERSION_LENGTH).transform(
  (version): FirmwareVersion => ({
    major: version.readUInt8(0),
    minor: version.readUInt8(1),
    patch: version.readUInt8(2),
  }),
);
