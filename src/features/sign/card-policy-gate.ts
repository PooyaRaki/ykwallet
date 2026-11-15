import { drawBox } from '#src/terminal/layout.ts';
import { painterFor } from '#src/terminal/painter.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import type { CardInfo } from '#src/device/yubikey.types.ts';
import type { TextOutput } from '#src/terminal/terminal.types.ts';
import { INSECURE_CARD_WARNING } from '#src/features/sign/sign.constants.ts';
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
  const paint = painterFor(stderr);
  const violations = evaluateCardPolicy(info);
  for (const violation of violations) {
    stderr.write(`${paint(`${EMOJI.error} Policy violation: ${violation}`, 'danger')}\n`);
  }
  if (violations.length > 0) {
    if (!acceptInsecureCard) {
      throw new Error(
        'The card does not meet the signing policy; refusing to sign (override with --i-accept-insecure-card)',
      );
    }
    stderr.write(drawBox([INSECURE_CARD_WARNING], { title: `${EMOJI.alert} WARNING`, role: 'danger' }, paint));
  }
  for (const recommendation of describeCardRecommendations(info)) {
    stderr.write(`${paint(`${EMOJI.hint} Recommendation: ${recommendation}`, 'warning')}\n`);
  }
}
