# Flyscape team instructions

Read [PROJECT_MEMORY.md](PROJECT_MEMORY.md) for the current project state, decisions and known limitations. Check the source before relying on a snapshot. Update the shared memory in the same change when a decision, data contract, deployment path or milestone changes. Keep private notes, personal data and credentials out of these files.

- Use a feature branch and a pull request to `main` for team work. Check the target repository before pushing. Keep private changes in the team repository unless the owner approves a public release.
- Keep user-visible text in English, Bahasa Malaysia and Simplified Chinese via `languages.js`. Preserve mobile layouts and the offline path.
- Use synthetic inputs for tests and screenshots. Keep secrets out of browser bundles, public assets, logs, fixtures and CI artifacts. Confirm cost, rights and privacy implications before adding external services.
- No AI reviewer, paid model or API key is required. Use the build, browser checks and scoped human review below.

## Scope the change

- Start with `git diff --stat` and summarize the affected behavior before giving findings. For uncommitted changes, also inspect `git diff --cached --stat` and `git status --short` for staged and untracked files. For a commit, use `git show --stat <sha>`. For a branch, use `git diff --stat <base>...HEAD`.
- Match the review target to one feature or a small related set of changes. Inspect adjacent code only as needed to verify behavior or identify callers. Keep unrelated files and formatting outside the patch.

## Review and triage

- Prioritize API and public interface contracts, validation at data boundaries, rejected promises and partial failures, permission checks, and security regressions. For each public interface change, list affected callers and any compatibility or migration implications.
- Report concrete findings in priority order with file and line, the conditions that cause the problem, its impact, and the smallest viable fix. Identify assumptions and checks that could not run. State explicitly when no actionable issues are found within the chosen scope.
- The reviewer produces findings without changing source. Confirm the findings selected for repair before editing. Recheck the affected callers after fixing and rerun the relevant verification scripts.

## Verify

- Prefer repository scripts. Run lint, type checks, or unit tests when the project defines them. Flyscape currently provides a build and browser tests, with commands in the README.
- Match the verification to the change and report the actual result. When a check cannot run, report the specific blocker and the smallest set of manual steps needed to verify it.
