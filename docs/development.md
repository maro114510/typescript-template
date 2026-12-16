# Development guide

How to work day to day in a repository made from this template. The [README](../README.md) covers what the template is, the first run, and what each script guarantees. This guide covers running one gate, hooks, CI jobs, releases, and what to do when something fails.

## Running gates

Every caller, a developer, CI, the hook, or an agent, runs a script with `pnpm run <name>`. Only `pnpm run` and `pnpm exec` use the Node.js that `devEngines.runtime` pins. A bare `node` uses whatever Node.js is on your `PATH`.

| To do this | Run |
|---|---|
| Run every gate before you push | `pnpm run check` |
| Run one gate on its own | `pnpm run <name>`, for example `pnpm run lint` |
| Run the tests of one file | `pnpm run test src/index.test.ts` |
| Fix formatting | `pnpm run format`, then commit the result |
| Build and run the sample | `pnpm run build`, then `pnpm run start` |

- `check` stops at the first failing gate and runs no later one. Fix that gate, then run `check` again.
- A gate run alone and the same gate inside `check` read the same configuration, so they agree.
- No gate in `check` rewrites a tracked file. Only `format` does, and it is never part of `check`.
- Every script name and guarantee is in the [README](../README.md#commands).

## Hooks

The pre-commit hook is opt-in. Installing the dependencies never installs it, because an automatic install would change the Git directory that every worktree shares. Opt in once in your clone, as the [README](../README.md#pre-commit-hook) says:

```bash
pnpm exec lefthook install
```

| What the hook does | Detail |
|---|---|
| Format | Runs the formatter in check mode on the staged files, and rejects the commit when one is unformatted |
| Secrets | Runs the secret scan on the staged files, and rejects the commit when one holds a secret |

To remove it, run `pnpm exec lefthook uninstall`. The hook is a convenience, and CI runs every gate regardless.

## CI jobs

CI runs on every pull request and on every push to `main`. The jobs of the `CI` workflow:

| Job | What it does |
|---|---|
| `check` | Installs from the lockfile and runs `pnpm run check` on the pinned Node.js |
| `check-min-node` | Runs `pnpm run check` on the Node.js minimum that consumers get, 24.15.0, so code that calls a newer API fails here |
| `renovate-config` | Validates `renovate.json` in strict mode |
| `package` | Builds and packs the tarball the way a release does, and runs `pack:check` on it |
| `smoke` | Builds and starts the sample on macOS and on Windows |

Two more workflows run outside `CI`:

| Workflow | When | What it does |
|---|---|---|
| `PR title` | A pull request is opened, edited, pushed to, or reopened | Rejects a title that does not follow Conventional Commits |
| `Audit` | Every day on a schedule, never on a pull request | Runs `pnpm run audit-policy`, which fails on a `high` or `critical` advisory |

Name the pull request title in the Conventional Commits form, for example `feat: add the parser`. The release tool reads that type to pick the next version.

## Releases

A release goes out through a pull request. The pipeline is off in a generated repository until you turn it on.

```mermaid
flowchart TD
  push["push to main"] --> gate{"RELEASE_ENABLED is true"}
  gate -- no --> stop["no job runs"]
  gate -- yes --> rp["release-please job"]
  rp --> merged{"release PR merged"}
  merged -- no --> pr["release PR opened or updated, CI runs on it"]
  merged -- yes --> draft["tag and draft release created"]
  draft --> pack["package job: build and pack once, record the checksum"]
  pack --> pub["publish job: attach, compare, publish"]
  pub --> rel["immutable release"]
```

### Turn the pipeline on

A template copies files, not settings, variables, or secrets, so do these once, in this order.

1. Create a GitHub App owned by you, with write access to contents, pull requests, and issues, and install it on this repository only.
2. Store its client ID as the repository variable `RELEASE_APP_CLIENT_ID` and its private key as the repository secret `RELEASE_APP_PRIVATE_KEY`.
3. Enable immutable releases in the repository settings. Do it before the first release, because it applies to later releases only.
4. Set the repository variable `RELEASE_ENABLED` to `true`, last. Any other value leaves the pipeline off.

Set the default squash commit title to the pull request title in the repository settings. The title check reads the pull request title and never a commit message, so a squash that takes a single commit's own message could land a commit that the release tool ignores.

### Cut a release

1. Merge changes with Conventional Commits titles. Only `feat`, `fix`, `perf`, `revert`, and a breaking change of any type release anything.
2. Wait for release-please to open or update the release pull request. It changes `package.json`, `CHANGELOG.md`, and `.release-please-manifest.json`.
3. Let CI pass on the release pull request, review it, and merge it.
4. The package job builds and packs once, and the publish job attaches the tarball and its checksum to the draft, downloads them again to compare, and then publishes the release.

How the version moves:

| Commit | Version before 1.0.0 | Version from 1.0.0 |
|---|---|---|
| `fix` | Patch | Patch |
| `feat` | Minor | Minor |
| Breaking change, by `!` or a `BREAKING CHANGE` footer | Minor | Major |

The first version is 0.1.0. To reach 1.0.0, add a `Release-As: 1.0.0` footer to a commit.

If the publish job fails after the draft exists, re-run the failed jobs of that run. Release-please does not report that release again, and the re-run finishes the existing draft.

### Verify a release

A consumer checks a published release with `gh release verify <tag>` and `gh release verify-asset <tag> <file>`. The tarball installs from the file, and the package stays private, so nothing is published to a registry.

## Troubleshooting

| What you see | Cause | What to do |
|---|---|---|
| `pnpm install --frozen-lockfile` fails | `package.json` and `pnpm-lock.yaml` disagree | Run `pnpm install`, then commit the lockfile with the change |
| `ERR_PNPM_IGNORED_BUILDS` after adding a dependency | The dependency has an install script, and none is allowed by default | Read the script. Record `true` or `false` for it under `allowBuilds` in `pnpm-workspace.yaml`, with the reason in the same pull request |
| `ERR_PNPM_NO_MATURE_MATCHING_VERSION` or `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | The version is younger than the 3 day `minimumReleaseAge` | Wait, or choose an older version. For an urgent security fix, add its exact `name@version` to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, with a comment naming the advisory |
| `pnpm run start` fails with `Cannot find module` and `dist/main.js` | `start` runs the built output and does not build first | Run `pnpm run build` first |
| `format:check` fails | A file differs from the formatter's output | Run `pnpm run format`, then commit the result |
| `lint` fails on a warning | The gate runs with `--deny-warnings` | Fix the code. Never add a disable comment or turn the rule off |
| `coverage` fails below 100 | A statement, branch, function, or line is untested | Add a test that asserts its outcome. Never exclude the code from coverage |
| `check` passes and `check-min-node` fails | The code calls an API that Node.js 24.15.0 lacks | Use an API the minimum has |
| `PR title` fails | The title does not follow Conventional Commits | Edit the title, for example `fix: handle an empty name` |
| `Audit` fails | A `high` or `critical` advisory affects a dependency | Update the dependency. Only when no fix exists, add an entry with `id`, `reason`, and `until` to `audit-exceptions.json` |
| A script behaves differently from CI | It ran on another Node.js than the pinned one | Run it through `pnpm run` or `pnpm exec` |

The decision records in [`docs/decisions`](decisions/) explain why each rule exists and when it would change.
