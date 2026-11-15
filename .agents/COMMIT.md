## Git authorization

- Choose commit boundaries, titles, branch, and remote using repository conventions and task context. Include only changes belonging to the task.
- Ask only when a material ambiguity cannot be resolved with available context and reasonable judgment.
- Tags and pull requests still require explicit authorization.

## Workflow

- Inspect the branch, remotes, staged and unstaged changes, and untracked files. Determine scope from the current task and any explicit file or change selection; preserve unrelated changes, including their staging state.
- Run verification appropriate to the changes before committing. Resolve failures within scope or report the blocker; do not bypass checks or signing.
- Choose whether to create a new commit or amend the latest commit. Amend when the changes belong to the same atomic concern and the amended history can be pushed normally without a force push. Check current remote refs before deciding; if that cannot be established, create a new commit. Amending published history requires an explicit request.
- When pushing is authorized, use the current branch's configured upstream or an unambiguous repository destination. If nothing remains to commit, push existing task commits if needed; if already synchronized, report that.
- If a push is rejected, inspect the cause. Do not force-push without authorization. Report unresolved conflicts or destination ambiguity.
- Report resulting commit IDs and the push destination, or the specific blocker. Commit and push authorization does not include deployments.

## Git

- When committing, group related changes into coherent commits.
- If the staged diff spans multiple independent concerns, split it into multiple commits before committing.
- Do not bundle unrelated docs, tooling, refactors, behavior changes, and test rewrites into one commit unless they are all required for the same single concern.
- Prefer grouping by reason for change, not by file type. A commit should answer one clear "why now?".
- Before committing, inspect both staged and unstaged diffs and write a short commit plan.
- The commit plan must list each proposed commit title and the files or hunks it will include.
- If the diff contains more than one concern, do not commit until the split is explicit.
- Treat runtime behavior changes, CI/workflow changes, test infrastructure changes, docs/readme changes, local dev tooling or compose changes, migration scripts, and pure refactors as separate concerns by default.
- Only combine concerns when one cannot work without the other in the same commit. State that reason before committing.
- Resolve commit boundaries using the independent-concern and revertability rules below. Ask only when a material ambiguity remains after reviewing available context.

## Commit-plan quality gate

Before presenting a commit plan:

1. Inventory every independently revertible reason for change.
2. Create a separate commit for each reason unless separating it would leave either commit uncompilable or invalid.
3. Treat these as separate by default:
   - Repository policy or documentation.
   - Pure refactoring.
   - Bug fixes.
   - Distinct user-visible features.
   - Tooling, CI, migrations, or test infrastructure.
4. Keep tests with the behavior they verify.
5. If one file contains multiple concerns, allocate exact hunks to each commit and plan partial staging. Shared files are not a reason to combine concerns.
6. Apply the revertability test: if one part could reasonably be reverted without reverting another, split it.
7. Do not combine changes merely because they affect the same subsystem, release, workflow, or broad feature theme.
8. Before committing, perform a second-pass atomicity review and explicitly state why every multi-file commit is one indivisible concern.

For every proposed commit, list:

- The conventional commit title.
- A one-sentence reason.
- The exact files or hunks.
- Any dependency on an earlier proposed commit.

After this quality gate passes, carry out commit or push actions when requested by the user or directed by an applicable skill, without additional confirmation.

## Commit-signature verification

After creating each commit:

1. Inspect the raw commit object for a `gpgsig` block.
2. Classify the result as exactly one of:
   - `unsigned`: No `gpgsig` block exists.
   - `signed, unverified`: `gpgsig` exists but verification cannot run.
   - `verified`: Cryptographic verification succeeds.
   - `invalid`: Verification runs and rejects the signature.
3. Never infer that a commit is unsigned solely from:
   - `%G?` returning `N`.
   - `git log --show-signature`.
   - `git verify-commit` failing.
4. If output mentions `gpg.ssh.allowedSignersFile`, treat verification as unavailable, not as evidence that the signature is missing.
5. Do not amend or rewrite a commit until the raw object has been checked.

- Use conventional commit titles.
- Add a short title and a body explaining what changed and why.
- Every commit MUST use the repository owner's configured Git identity and be cryptographically signed with the owner's configured signing key. NEVER use an agent identity or key, placeholder identity values such as `[EMAIL]`, or bypass signing. If signing fails, stop and report the blocker.
- NEVER add any `Co-authored-by:` trailer, agent signature, agent `Signed-off-by:` trailer, or generated-by/AI attribution to commit messages. No co-authors are permitted. This applies to every agent and tool, including Codex, Claude, and OpenCode, and to new, amended, rebased, and rewritten commits.
- Before creating each commit, inspect the complete message and remove all co-author trailers and agent attribution. After creating it, inspect the raw commit for `gpgsig`, verify its cryptographic signature using the verification procedure above, and confirm the message contains no co-author trailers or agent attribution. Never report an unverified signature as verified.
