# AGENTS.md

Rules for AI agents working in this repository.

## Run `check` before claiming done

Run `pnpm run check` and see it exit 0 before you say any work is done, fixed, or passing.

## Follow `docs/decisions/`

The records in [`docs/decisions/`](docs/decisions/) are authoritative for tool and rule choices. The commands and what each guarantees are in [`t2-layout.md`](docs/decisions/t2-layout.md).

## Keep changes minimal

Change only what the task requires. Leave adjacent code, comments, and formatting as they are, and report an unrelated problem instead of fixing it.

## Generated files

- Never edit a generated file by hand. Change its source or run its tool, and commit the result.
  - `pnpm-lock.yaml` comes from `pnpm install`, and goes in the same commit as the `package.json` change that caused it.
  - `CHANGELOG.md`, `.release-please-manifest.json`, and the `version` in `package.json` come from release-please. Only its release pull request changes them.
  - `dist` and `coverage` are build output that Git ignores. Never commit them.

## Dependencies

- Add a dependency only when the task needs it, and say in the pull request what it is for and why no existing dependency or Node.js built-in does it.
- Pin an exact version with `pnpm add --save-exact`, and never write a dependency into `package.json` by hand.
- Record the reason in the same pull request for each of these.
  - An install script: `true` or `false` for the package under `allowBuilds` in `pnpm-workspace.yaml`.
  - A version younger than the release age: its exact `name@version` in `minimumReleaseAgeExclude`, with a comment naming the advisory.
  - An audit exception: an entry in `audit-exceptions.json` with `id`, `reason`, and `until`.

## Secrets

- Never put a secret in code, a fixture, a test, a log, a pull request, or a commit message. This covers tokens, keys, passwords, and real credentials.
- Build a dummy secret from pieces, as `scripts/dummy-secret.ts` does, so no tracked file holds a literal that a scanner flags.
- Never print an environment variable or a secret in a script or a workflow step.
- Never add an ignore or an allowed string to the secret scan to make it pass. If a real secret was committed, report it, because it must be rotated and removing it from the tree is not enough.

## Workflows

- Never weaken the permissions of a workflow. Keep `contents: read` at the top, and give a job more only when it needs it, naming the one permission and not `write-all`.
- Pin every action to a full commit SHA with its version in a comment, and set `persist-credentials: false` on checkout.
- Never put untrusted input such as a pull request title into a `run` step through `${{ }}`. Pass it through `env`.
- Never skip or disable the `workflows` gate to make a change pass.

## Never

- Suppress lint, by a disable comment or by turning off or ignoring a rule to make a lint gate pass.
- Write an empty test, one that asserts nothing about the behavior it names.
- Pad coverage, by tests that run code without asserting its outcome, or by excluding code from coverage.
