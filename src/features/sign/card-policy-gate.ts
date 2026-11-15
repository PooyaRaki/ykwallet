import type { CardInfo } from '#src/device/yubikey.types.ts';
import type { TextOutput } from '#src/terminal/terminal.types.ts';
import { PIN_BLOCKED_MESSAGE } from '#src/features/common/common.constants.ts';
import { evaluateCardPolicy, describeCardRecommendations } from '#src/device/card-policy.ts';

/**
 * Applies the card policy: refuses a blocked user PIN (no tries left) unconditionally, before anything is shown;
 * then prints violations and refuses unless overridden (then prints a loud warning), and prints the recommendations.
 *
 * @param {CardInfo} info - What the card reported about its PIN, key and security settings.
 * @param {boolean} acceptInsecureCard - `true` when `--i-accept-insecure-card` was given.
 * @param {TextOutput} stderr - Where violations, warnings and recommendations are printed.
 *
 * @throws {Error} If the user PIN is blocked (even with the override), or the card violates the policy and the override was
 * not given.
 */
export function enforceCardPolicy(info: CardInfo, acceptInsecureCard: boolean, stderr: TextOutput): void {
  if (info.pinTriesLeft === 0) {
    throw new Error(PIN_BLOCKED_MESSAGE);
  }
  const violations = evaluateCardPolicy(info);
  for (const violation of violations) {
    stderr.write(`Policy violation: ${violation}\n`);
  }
  if (violations.length > 0) {
    if (!acceptInsecureCard) {
      throw new Error(
        'The card does not meet the signing policy; refusing to sign (override with --i-accept-insecure-card)',
      );
    }
    stderr.write(
      '!!! WARNING: --i-accept-insecure-card given: signing with a card that violates the signing policy !!!\n',
    );
  }
  for (const recommendation of describeCardRecommendations(info)) {
    stderr.write(`Recommendation: ${recommendation}\n`);
  }
}
