# Development guide

How to work day to day in this repository: the commands, the hook, the CI jobs, and what to do when something fails.

## Commands

Run every script with `pnpm run <name>`, in CI, in a hook, and by hand. A bare `node` or `npm run` uses whatever Node.js is on your `PATH` instead of the pinned one. Install with pnpm only, because npm, Bun, and Yarn write another lockfile and skip the policies of `pnpm-workspace.yaml`.

Run `pnpm run check` before you push. It runs these gates in this order, changes no tracked file, and stops at the first failure:

| Gate | What it guarantees |
|---|---|
| `format:check` | Exits non-zero when any file differs from the formatter's output, and lists it |
| `typecheck` | Exits non-zero on any type error, including a wrong expectation in a type test, without emitting files |
| `lint` | Runs the type-aware linter, and exits non-zero on any error and on any warning. Never applies a fix |
| `dead-code` | Exits non-zero on an unused file, export, or dependency |
| `workflows` | Exits non-zero on a GitHub Actions workflow, or an action under `.github/actions`, that has an insecure pattern zizmor knows. A workflow that passes can still be broken |
| `secrets` | Exits non-zero when a file under version control holds a secret in a format secretlint knows |
| `coverage` | Runs every test once with coverage over every source file, and exits non-zero on a failing test or any metric below 100 |
| `build` | Removes `dist`, then compiles `src` into JavaScript and declarations in `dist`. Exits non-zero on any compiler error |

These scripts are not part of `check`:

| Script | What it does |
|---|---|
| `format` | Rewrites every file in the formatter's scope. Commit the result |
| `test` | Runs every test once, never in watch mode, and exits non-zero on a failing test |
| `mutation` | Changes the code under `src` in small ways, runs the tests against each change, and exits non-zero when any change passes them. It shows a weak assertion that coverage does not. CI does not run it |
| `audit-policy` | Audits the dependencies against the live registry, and exits non-zero on a blocking advisory or an invalid exception |
| `node-policy` | Reads the live release list of nodejs.org, and exits non-zero when the line of the pinned Node.js has a newer release marked as a security release, or when the list cannot be read |
| `pr-title` | Reads one pull request title from standard input, and exits non-zero unless it follows Conventional Commits |

## Changing scripts and versions

Rules for a script in `package.json`:

- Use no shell syntax beyond `&&` and quoted arguments, because scripts also run under `cmd.exe` on Windows. Put anything more in a Node.js file under `scripts`.
- Never name a script `install`, `prepare`, or `pre` or `post` followed by another script's name, because pnpm runs it without being asked.
- Never let a gate in `check` change a tracked file. A fixing mode gets its own script, as `format` does.

Rules for a version:

| Version | Rule |
|---|---|
| Every dev dependency | Pin it exactly, with no range |
| `vitest` and `@vitest/coverage-v8`, `oxlint` and `oxlint-tsgolint`, `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` | Move each pair together |
| Development Node.js in `devEngines.runtime` | Stay on the newest Active LTS line |
| Consumer minimum Node.js | Raise it only in a major version. Change `engines.node`, `NODE_MIN` in `.github/workflows/ci.yml`, `@types/node`, its limit in `.github/dependabot.yml`, and every mention of the old version together |
| A version in `minimumReleaseAgeExclude` | Only the repository owner allows it, and only to fix a `high` or `critical` advisory. Drop the entry in the next dependency pull request after the version is 3 days old |
| `devEngines.runtime` and `packageManager` in `package.json` | Raise them by hand |
| zizmor in `scripts/workflows.ts` | Dependabot does not update it. Raise the version and every digest by hand |

A person reviews every Dependabot pull request. Never add a workflow that merges them automatically.

## Pre-commit hook

An opt-in hook rejects a commit that stages an unformatted file or a file that holds a secret. Installing the dependencies never installs it, because every worktree shares the Git directory it changes. CI runs every gate regardless.

To opt in, run this once in your clone:

```bash
pnpm exec lefthook install
```

To remove it, run `pnpm exec lefthook uninstall`.

## CI jobs

CI runs on every pull request and on every push to `main`. The jobs of the `CI` workflow:

| Job | What it does |
|---|---|
| `check` | Installs from the lockfile, and runs `pnpm run check` on the pinned Node.js |
| `check-min-node` | Runs `pnpm run check` on the Node.js minimum that consumers get, 24.15.0, so code that calls a newer API fails here |

Two more workflows run outside `CI`:

| Workflow | When | What it does |
|---|---|---|
| `PR title` | A pull request is opened, edited, pushed to, or reopened | Rejects a title that does not follow Conventional Commits |
| `Audit` | Every day on a schedule, never on a pull request | Runs `pnpm run audit-policy`, which fails on a `high` or `critical` advisory, and `pnpm run node-policy`, which fails on a newer security release of the pinned Node.js line |

`node-policy` sees only the releases that the nodejs.org release list marks as security releases. The list does not mark every one: 26.15.1 fixed the critical CVE-2026-143945 without the mark, so the check would not have reported a pin on 26.15.0. Keep checking the [Node.js security announcements](https://nodejs.org/en/blog/vulnerability) for a release that fixes the development Node.js.

Name the pull request title in the Conventional Commits form, for example `feat: add the parser`.

## Releases

The type in a pull request title picks the next version. [The release guide](releasing.md) covers turning releases on, cutting, installing, and correcting one.

`check` ends with one more gate, `pack:check`, after `build`. The `package` job of CI runs it too, on a tarball packed the way a release packs it. It packs the tarball, compares its file list with the allowed list, and installs it into a temporary project. There it runs each command in `bin` with `--help`, and imports the package when it has `exports`. It fails on any difference, and on a command that has no `#!` line or does not end within 10 seconds.

## Troubleshooting

| What you see | Cause | What to do |
|---|---|---|
| `pnpm install --frozen-lockfile` fails | `package.json` and `pnpm-lock.yaml` disagree | Run `pnpm install`, then commit the lockfile with the change |
| `ERR_PNPM_IGNORED_BUILDS` after adding a dependency | The dependency has an install script, and none is allowed by default | Read the script. Record `true` or `false` for it under `allowBuilds` in `pnpm-workspace.yaml`, with the reason in the same pull request |
| `ERR_PNPM_NO_MATURE_MATCHING_VERSION` or `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | The version is younger than the 3 day `minimumReleaseAge` | Wait, or choose an older version. For an urgent security fix, add its exact `name@version` to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, with a comment naming the advisory |
| `format:check` fails | A file differs from the formatter's output | Run `pnpm run format`, then commit the result |
| `lint` fails on a warning | The gate runs with `--deny-warnings` | Fix the code. Never add a disable comment or turn the rule off |
| `coverage` fails below 100 | A statement, branch, function, or line is untested | Add a test that asserts its outcome. Never exclude the code from coverage |
| `check` passes and `check-min-node` fails | The code calls an API that Node.js 24.15.0 lacks | Use an API the minimum has |
| `PR title` fails | The title does not follow Conventional Commits | Edit the title, for example `fix: handle an empty name` |
| `Audit` fails | A `high` or `critical` advisory affects a dependency | Update the dependency. Only when no fix exists, add an entry with `id`, `reason`, and `until` to `audit-exceptions.json` |
| `Audit` fails in `node-policy` | A newer security release of the pinned Node.js line exists, or the release list could not be read | Raise `devEngines.runtime` to the release that the message names or a newer one, then run `pnpm install`. When the list could not be read, run the job again |
| A script behaves differently from CI | It ran on another Node.js than the pinned one | Run it through `pnpm run` or `pnpm exec` |
