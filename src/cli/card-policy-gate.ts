import type { CardInfo } from '../types/card.types.ts';
import type { TextOutput } from '../types/cli.types.ts';
import { describeCardRecommendations, evaluateCardPolicy } from '../openpgp/card-policy.ts';

/**
 * Applies the card policy: prints violations and refuses unless overridden (then prints a loud warning), and prints
 * the recommendations.
 *
 * @param info - Card info read in the signing session.
 * @param acceptInsecureCard - True if `--i-accept-insecure-card` was given.
 * @param stderr - Output.
 * @throws If the card violates the policy and the override was not given.
 */
export function enforceCardPolicy(info: CardInfo, acceptInsecureCard: boolean, stderr: TextOutput): void {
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
