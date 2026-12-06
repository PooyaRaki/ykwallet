import { parseWith } from '#src/shared/validation/validation.ts';
import { ecPointSchema } from '#src/protocol/openpgp/openpgp.schemas.ts';
import { PUBLIC_KEY_TAG } from '#src/protocol/openpgp/openpgp.constants.ts';
import { findTlvValue, readBerLength } from '#src/protocol/apdu/ber-tlv.ts';
import { OPENPGP_MESSAGES } from '#src/protocol/openpgp/openpgp.messages.ts';

/**
 * Checks whether a response starts with the 7F49 public key template tag.
 *
 * @param {Buffer} response - The READ PUBLIC KEY response data.
 *
 * @returns {boolean} `true` when the 7F49 wrapper is present.
 */
function hasPublicKeyTemplate(response: Buffer): boolean {
  const [firstTagByte, secondTagByte] = PUBLIC_KEY_TAG.TEMPLATE;
  return response.at(0) === firstTagByte && response.at(1) === secondTagByte;
}

/**
 * Returns the bytes inside the 7F49 template, bounded by the template's declared length.
 *
 * @param {Buffer} response - The READ PUBLIC KEY response data, starting with 7F49.
 *
 * @returns {Buffer} The template content (a view into `response`).
 * @throws {Error} If the declared length runs past the end of the response.
 */
function readTemplateContent(response: Buffer): Buffer {
  const { valueLength, valueOffset } = readBerLength(response, PUBLIC_KEY_TAG.TEMPLATE.length);
  const endOffset = valueOffset + valueLength;
  if (endOffset > response.length) {
    throw new Error(OPENPGP_MESSAGES.truncatedPublicKey);
  }
  return response.subarray(valueOffset, endOffset);
}

/**
 * Pulls the EC point (tag 86) out of a public key response, with or without the 7F49 wrapper.
 *
 * @param {Buffer} response - The READ PUBLIC KEY response data.
 *
 * @returns {Buffer} The EC point bytes (a view into `response`), not yet validated.
 * @throws {Error} If the response contains no EC point, or the template length runs past the response.
 */
export function extractEcPoint(response: Buffer): Buffer {
  const content = hasPublicKeyTemplate(response) ? readTemplateContent(response) : response;
  const point = findTlvValue(content, PUBLIC_KEY_TAG.EC_POINT);
  if (point === undefined) {
    throw new Error(OPENPGP_MESSAGES.noPublicKey);
  }
  return point;
}

/**
 * Reads the signature key's public key out of a READ PUBLIC KEY or GENERATE response.
 *
 * @param {Buffer} response - The response data, without the status word.
 *
 * @returns {Buffer} The uncompressed secp256k1 point (`04 ‖ x ‖ y`).
 * @throws {Error} If the response holds no EC point, or it is not a 65-byte uncompressed point on secp256k1.
 */
export function parseSignaturePublicKey(response: Buffer): Buffer {
  return parseWith(ecPointSchema, extractEcPoint(response), OPENPGP_MESSAGES.command.publicKeyFromCard);
}
