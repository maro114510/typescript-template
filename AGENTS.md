# AGENTS.md

Rules for AI agents working in this repository.

## Run `check` before claiming done

Run `pnpm run check` and see it exit 0 before you say any work is done, fixed, or passing.

The [README](README.md#commands) lists the commands and what each guarantees.

## Keep changes minimal

Change only what the task requires. Leave adjacent code, comments, and formatting as they are, and report an unrelated problem instead of fixing it.

## Tools and code

- Keep one tool per duty. Never add a second tool for a duty, or a rule that reports a defect another gate already reports.
- Keep importing `src/index.ts` free of side effects.
- Keep `src/main.ts`, the command of the package, to passing its input, such as the arguments, to the library and printing the result. Coverage excludes it and `pack:check` only runs it with `--help`, so a function or a branch goes in a measured file.
- Keep this file the only agent instruction file. Never add a `CLAUDE.md` or another file for one tool.

The [development guide](docs/development.md#changing-scripts-and-versions) has the rules for changing a script or a version.

## Tests

- Test the normal, boundary, and error cases of every exported function or behavior.
- Never use `.todo`, `skipIf`, `runIf`, a skip inside a test, or a retry. No gate rejects them.
- Fix a test that fails only sometimes by controlling the time, randomness, or order it depends on, or delete it with the reason in the commit.

## Generated files

- Never edit a generated file by hand. Change its source or run its tool, and commit the result.
  - `pnpm-lock.yaml` comes from `pnpm install`, and goes in the same commit as the `package.json` change that caused it.
  - `CHANGELOG.md`, `.release-please-manifest.json`, and the `version` in `package.json` come from release-please. Only its release pull request changes them.
  - `dist` and `coverage` are build output that Git ignores. Never commit them.

## Dependencies

- Add a dependency only when the task needs it, and say in the pull request what it is for and why no existing dependency or Node.js built-in does it.
- Record the reason in the same pull request for each of these.
  - An install script: `true` or `false` for the package under `allowBuilds` in `pnpm-workspace.yaml`.
  - A version younger than the release age: its exact `name@version` in `minimumReleaseAgeExclude`, with a comment naming the advisory.
  - An audit exception: an entry in `audit-exceptions.json` with `id`, `reason`, and `until`.

## Secrets

- Never put a secret in code, a fixture, a test, a log, a pull request, or a commit message. This covers tokens, keys, passwords, and real credentials.
- Build a dummy secret from pieces, as `scripts/dummy-secret.ts` does, so no tracked file holds a literal that a scanner flags.
- Never add an ignore or an allowed string to the secret scan to make it pass.

## Workflows

- Never weaken the permissions of a workflow. Keep `contents: read` at the top, and give a job more only when it needs it, naming the one permission and not `write-all`.
- Pin every action to a full commit SHA with its version in a comment, and set `persist-credentials: false` on checkout.
- Never put untrusted input such as a pull request title into a `run` step through `${{ }}`. Pass it through `env`.
- Never release with a personal access token. The release jobs use the token of the GitHub App.
- Never skip or disable the `workflows` gate to make a change pass.

## Never

- Suppress lint, by a disable comment or by turning off or ignoring a rule to make a lint gate pass.
- Write an empty test, one that asserts nothing about the behavior it names.
- Pad coverage, by tests that run code without asserting its outcome, or by excluding code from coverage.
