# Flyscape review workflow

## Scope the change

- After implementing one feature, stop editing and run an independent, read-only Codex review before proposing fixes. In an interactive Codex session, use `/review`. In a separate terminal session, use the review commands in the README.
- Start with `git diff --stat` and summarize the affected behavior before giving findings. For uncommitted changes, also inspect `git diff --cached --stat` and `git status --short` for staged and untracked files. For a commit, use `git show --stat <sha>`. For a branch, use `git diff --stat <base>...HEAD`.
- Match the review target to one feature or a small related set of changes. Inspect adjacent code only as needed to verify behavior or identify callers. Keep unrelated files and formatting outside the patch.

## Review and triage

- Prioritize API and public interface contracts, validation at data boundaries, rejected promises and partial failures, permission checks, and security regressions. For each public interface change, list affected callers and any compatibility or migration implications.
- Report concrete findings in priority order with file and line, the conditions that cause the problem, its impact, and the smallest viable fix. Identify assumptions and checks that could not run. State explicitly when no actionable issues are found within the chosen scope.
- The reviewer produces findings without changing source. Confirm the findings selected for repair before editing. Recheck the affected callers after fixing and rerun the relevant verification scripts.

## Verify

- Prefer repository scripts. Run lint, type checks, or unit tests when the project defines them. Flyscape currently provides a build and browser tests, with commands in the README.
- Match the verification to the change and report the actual result. When a check cannot run, report the specific blocker and the smallest set of manual steps needed to verify it.
