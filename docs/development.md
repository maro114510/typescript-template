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

`check` stops at the first failing gate. Fix that gate, then run `check` again. Every script and its guarantee is in the [README](../README.md#commands).

## Changing scripts and versions

Rules for a script in `package.json`:

- Use no shell syntax beyond `&&` and quoted arguments, because scripts also run under `cmd.exe` on Windows. Put anything more in a Node.js file under `scripts`.
- Never name a script `install`, `prepare`, or `pre` or `post` followed by another script's name, because pnpm runs it without being asked.
- Never let a gate in `check` change a tracked file. A fixing mode gets its own script, as `format` does.

Rules for a version:

| Version | Rule |
|---|---|
| Every dev dependency | Pin it exactly, with no range |
| `vitest` and `@vitest/coverage-v8`, `oxlint` and `oxlint-tsgolint` | Move each pair together |
| Development Node.js in `devEngines.runtime` | Stay on the newest Active LTS line |
| Consumer minimum Node.js | Raise it only in a major version. Change `engines.node`, `NODE_MIN` in `.github/workflows/ci.yml`, `@types/node`, its limit in `.github/dependabot.yml`, and every mention of the old version together |
| A version in `minimumReleaseAgeExclude` | Only the repository owner allows it, and only to fix a `high` or `critical` advisory. Drop the entry in the next dependency pull request after the version is 3 days old |
| `devEngines.runtime` and `packageManager` in `package.json` | Raise them by hand |
| zizmor in `scripts/workflows.ts` | Dependabot does not update it. Raise the version and every digest by hand |

A person reviews every Dependabot pull request. Never add a workflow that merges them automatically.

## Hooks

The pre-commit hook is opt-in, and the [README](../README.md#pre-commit-hook) gives the one command that installs it.

| What the hook does | Detail |
|---|---|
| Format | Runs the formatter in check mode on the staged files, and rejects the commit when one is unformatted |
| Secrets | Runs the secret scan on the staged files, and rejects the commit when one holds a secret |

To remove it, run `pnpm exec lefthook uninstall`. The hook is a convenience, and CI runs every gate regardless.

## CI jobs

CI runs on every pull request and on every push to `main`. The jobs of the `CI` workflow:

| Job | What it does |
|---|---|
| `check` | Installs from the lockfile, runs `pnpm run check` on the pinned Node.js, and starts the built sample |
| `check-min-node` | Runs `pnpm run check` on the Node.js minimum that consumers get, 24.15.0, so code that calls a newer API fails here |
| `package` | Builds and packs the tarball the way a release does, and runs `pack:check` on it |

Two more workflows run outside `CI`:

| Workflow | When | What it does |
|---|---|---|
| `PR title` | A pull request is opened, edited, pushed to, or reopened | Rejects a title that does not follow Conventional Commits |
| `Audit` | Every day on a schedule, never on a pull request | Runs `pnpm run audit-policy`, which fails on a `high` or `critical` advisory, and `pnpm run node-policy`, which fails on a newer security release of the pinned Node.js line |

`node-policy` sees only the releases that the nodejs.org release list marks as security releases. The list does not mark every one: 26.15.1 fixed the critical CVE-2026-143945 without the mark, so the check would not have reported a pin on 26.15.0. Keep checking the [Node.js security announcements](https://nodejs.org/en/blog/vulnerability) for a release that fixes the development Node.js.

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
  pack --> wait["wait for the required reviewer, if one is set"]
  wait --> pub["publish job: attach, compare, publish"]
  pub --> rel["immutable release"]
```

### Turn the pipeline on

A template copies files, not settings, variables, or secrets, so do these once, in this order.

1. Create a GitHub App owned by you, with write access to contents, pull requests, and issues, and install it on this repository only.
2. Store its client ID as the repository variable `RELEASE_APP_CLIENT_ID` and its private key as the repository secret `RELEASE_APP_PRIVATE_KEY`.
3. Enable immutable releases in the repository settings. Do it before the first release, because it applies to later releases only.
4. Create an [environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named `release` in the repository settings, and add yourself under **Required reviewers**. Clear **Allow administrators to bypass configured protection rules**. If you are the only reviewer, leave **Prevent self-review** off, because it would keep you from approving a release you merged.
5. Clear **Allow auto-merge** in the repository settings, so that a person merges every release pull request.
6. Set the repository variable `RELEASE_ENABLED` to `true`, last. Any other value leaves the pipeline off.

The approval in step 4 has limits:

- A private repository on GitHub Free, Pro, or Team [cannot set a required reviewer](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers). There, and wherever step 4 is skipped, merging the release pull request publishes with no further step.
- It does not stop anyone who has the owner's credentials, an AI agent included. They can approve the release or change any of these settings.

Set the default squash commit title to the pull request title in the repository settings. The title check reads the pull request title and never a commit message, so a squash that takes a single commit's own message could land a commit that the release tool ignores.

### Cut a release

1. Merge changes with Conventional Commits titles. Only `feat`, `fix`, `perf`, `revert`, and a breaking change of any type release anything.
2. Wait for release-please to open or update the release pull request. It changes `package.json`, `CHANGELOG.md`, and `.release-please-manifest.json`.
3. Let CI pass on the release pull request, review it, and merge it.
4. The package job builds and packs once. When the publish job then waits for approval, open the workflow run, select **Review deployments**, and approve.
5. The publish job attaches the tarball and its checksum to the draft, downloads them again to compare, and then publishes the release.

If the package or publish job fails while the release is still a draft, re-run the failed jobs of that run, except where the table says otherwise. Release-please does not report that release again, and the re-run finishes the existing draft.

| Failure | What to do |
|---|---|
| Nobody approved within 30 days | GitHub fails the job, and the run is then too old to re-run. That release stays an unpublished draft |
| `pnpm run check` fails in the package job | Re-run only when the cause was outside the code, such as a failed download. A re-run checks the same commit, so it cannot pass when the code is at fault, and that release stays an unpublished draft |
| `Check that the tag points at the packaged commit` | Look at the tag before you re-run. The re-run passes only when the tag exists and points at the commit the package was built from |
| `Check that the release is immutable` | The release is already published, so do not re-run. When its page does not show it as immutable, select **Enable release immutability** in the repository settings. This release stays mutable, and the setting affects later releases only |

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
| `Audit` fails in `node-policy` | A newer security release of the pinned Node.js line exists, or the release list could not be read | Raise `devEngines.runtime` to the release that the message names or a newer one, then run `pnpm install`. When the list could not be read, run the job again |
| A script behaves differently from CI | It ran on another Node.js than the pinned one | Run it through `pnpm run` or `pnpm exec` |
