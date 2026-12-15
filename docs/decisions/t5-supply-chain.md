# T5: Supply chain policy

Status: decided on 2026-12-15.

Dependencies, install scripts, workflows, tokens, and committed secrets are the main ways a public template is attacked. Several tools overlap here, and some GitHub features depend on the plan or the visibility of a repository. This record chooses one owner per concern and one rule set per owner. The Issues that follow only write what it fixes: the workflow gate [I2], the secret scanning gate [I3], the install policy [I4], the scheduled audit [I5], and the update automation [I6].

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Four records of this repository are cited by tag: the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [R1], the runtime and pinning rules from [docs/decisions/t1-runtime.md](t1-runtime.md) as [R2], the script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [R3], and the static analysis rules from [docs/decisions/t4-static.md](t4-static.md) as [R4].

No spike code is committed, as the Issue allows. The Spike scripts section lists every command that settles a claim no document settles. Each script ran on 2026-12-15 in a temporary directory outside the repository, on macOS arm64 with Node.js 26.13.0, and with pnpm 12.26.0 pinned by `packageManager` in each temporary project. The Renovate script ran on Node.js 26.13.1, because renovate 45.35.2 requires 26.13.1 or later in the 26 line. Each script exits 0 when every check holds, and a negative check passes only when the tool rejects the fixture with a non-zero exit and the expected text. No script writes to GitHub. Some read release assets, the registry, and, for the Renovate lookup of Actions, use the token of `gh` for read access. The Checks section lists what each returned.

## Candidates

### Dependency update bot

| Candidate | What it is |
|---|---|
| Dependabot | The GitHub-native updater, configured by `.github/dependabot.yml`. Its ecosystem for pnpm is `npm` [S2]. Version updates and security updates are separate features [S1] [S3] |
| Renovate as a hosted app | The Mend Renovate GitHub App, installed by the owner on the repository, configured by `renovate.json` [S7] |
| Renovate self-hosted | The `renovatebot/github-action` run from a workflow of the repository, with a long-lived token as a secret [S9] |
| Two bots | Each for the part it does best. Excluded by the Issue |

### Install scripts

| Candidate | What it is |
|---|---|
| Deny by default, empty allowlist | `allowBuilds` names only packages that are denied, and every package with an install script that is not named fails the install |
| Named allowlist | `allowBuilds` sets `true` for each package whose script a person reviewed |
| Allow all | `dangerouslyAllowAllBuilds`. Excluded by the Issue, listed for the comparison |

### Minimum release age

| Candidate | What it is |
|---|---|
| None | `minimumReleaseAge: 0` |
| The pnpm default | Unset, so 1440 minutes, which is 1 day [S14] |
| 3 days | 4320 minutes, set explicitly |
| 7 days | 10080 minutes, the value that [S14] gives as an example |

### Vulnerability audit

| Candidate | What it is |
|---|---|
| `pnpm audit` with a policy script | `pnpm audit --json` from the registry, read by a small script that applies the blocking severity and a file of exceptions with expiry |
| `pnpm audit` with its own ignore list | `pnpm audit --audit-level` with `audit.ignore` in `pnpm-workspace.yaml` [S15] |
| osv-scanner 2.7.1 | Google's scanner, which reads `pnpm-lock.yaml` and queries api.osv.dev, with `osv-scanner.toml` for exceptions [S17] [S18] |
| Dependabot alerts alone | The GitHub list of advisories for the dependency graph [S3] |

### Secret scanning

| Candidate | What it is |
|---|---|
| secretlint 14.1.0 | MIT, an npm package with rules built in [S21] |
| gitleaks 8.30.1 | MIT, a Go binary from the GitHub release [S22] |
| trufflehog 3.100.1 | AGPL-3.0, a Go binary from the GitHub release [S22] |
| detect-secrets 1.5.0 | Apache-2.0, a Python package, last released on 2024-05-06 [S22] |
| GitHub secret scanning and push protection | The hosted features [S23] |

### Workflow linting

| Candidate | What it is |
|---|---|
| zizmor 1.33.1 | MIT, a Rust binary that audits workflows for security defects [S19] |
| actionlint 1.7.12 | MIT, a Go binary that checks workflow syntax, expression types, and shell scripts [S20] |
| Both | Excluded by the Issue, listed for the comparison |

## Comparison

The criteria come from the Issue and from earlier records: one owner per concern, no required check depends on a feature that the plan or the visibility of a repository can remove, the same result locally and in CI on Linux, macOS, and Windows [R3], a gate that a fixture can prove, an exception that carries a reason and, where the tool allows it, an expiry, and no more installed code than the duty needs [R1].

### Update bot

| Criterion | Dependabot | Renovate hosted | Renovate self-hosted |
|---|---|---|---|
| Updates `package.json` dependencies and the SHA pins of Actions with their version comment | Yes [S2] | Yes, observed in the lookup of the Checks section [S4] [S5] | Same |
| Updates `packageManager` and `devEngines.runtime`, the pins of the runtime [R2] | Not documented, and a search of its source found no code that edits either field. Counted as not met | Yes, both found as dependency types in the lookup [S4] | Same |
| A validator that a CI job can run on the configuration | None found in the options reference [S1]. A JSON schema exists in a community catalog, not from GitHub | `renovate-config-validator`, exit 0 on the configuration and 1 on a misspelled option [S10] | Same |
| Waits for a minimum release age | `cooldown`, 3 days by default for version updates, never for security updates [S1] | `minimumReleaseAge` per version, with a pending status check, and security updates wait the age of `vulnerabilityAlerts`, null by default [S6] [S24] | Same |
| Extra credential or permission | None | App with read and write on Code, Workflows, Pull requests, and more [S8] | A long-lived token as a secret [S9] |
| Can this machine see that it runs | Yes. Security updates are enabled on this repository | No. Whether the app is installed cannot be read with a user token | No |
| Two bots | Dependabot security updates are enabled on this repository, so choosing Renovate means turning them off | Same | Same |

Findings that drive the decision:

- The update Issue must cover the runtime, the package dependencies, the toolchain versions, and the Actions, and its verification asks for an official validator [I6]. Only Renovate meets both with evidence. The lookup found `devEngines.runtime` and `packageManager` as dependency types and offered updates for both.
- The lookup also showed what the configuration must guard. Without a rule it offered `@types/node` 26, which would break the pin that follows the consumer minimum Node.js 24 [R1], and it read the manifest of a harness fixture, which every normal gate leaves out [R4]. With the two rules of the Decision section it did neither, and it left `engines.node`, the consumer minimum, without an update.
- pnpm re-checks the age of every lockfile entry in a frozen install, so a pull request that holds a version younger than the age fails CI. Renovate takes the larger of its own age and the age of the package manager only with the experimental `minimumReleaseAgePackageManagerSync` [S6]. Setting the same age in both, plus the default buffer of 30 minutes, keeps its pull requests above pnpm's age without the experimental option.
- Renovate is a hosted app with write permission on workflows [S8]. The cost is accepted because the pull requests it opens are reviewed and never merged by it, and the workflows keep `contents: read` [R3]. Self-hosting is worse, because it adds a token that lives in the repository.
- A lookup that read the real tree offered a version of knip, oxfmt, oxlint, and lefthook that was older than the newest one. The newest was younger than 3 days, so the age filter works as the table says.

### Install scripts

| Criterion | Empty allowlist | Named allowlist | Allow all |
|---|---|---|---|
| A new dependency with an install script runs code without a person deciding | No. The install fails with `ERR_PNPM_IGNORED_BUILDS` | No, for a package not named | Yes |
| Today's lockfile | One package has an install script, `lefthook`, and it is denied | The same, with `true` for none | Same |
| The opt-in hook of [R3] | Kept, because `lefthook: false` writes no hook | Broken if `lefthook` is `true`, because installing writes a hook | Broken |

Findings that drive the decision:

- The template needs no install script. `lefthook` is the only dependency of the lockfile that has one, and it writes a Git hook, which [R3] makes opt-in. The spike shows the three states: an unnamed package fails the install, `false` skips the script and writes no hook, and `true` runs it and writes one.
- `strictDepBuilds` is on by default, so no setting beyond the list is needed [S12]. A `false` entry beats `dangerouslyAllowAllBuilds` [S12].
- CI installs pass on Linux, macOS, and Windows with only `lefthook: false`, on the latest run of the CI workflow on the default branch.

### Minimum release age

| Criterion | None | 1 day, the default | 3 days | 7 days |
|---|---|---|---|---|
| A version published minutes ago can be installed | Yes | No | No | No |
| Equal to the default of the two bots for npm | No | No | Yes. The Renovate preset for npm and the Dependabot default cooldown are both 3 days [S1] [S11] | No |
| Delay before a non-urgent update | None | 1 day | 3 days | 7 days |
| Visible in the repository | Yes | No, the default lives in pnpm | Yes | Yes |

Findings that drive the decision:

- No source gives the time a malicious version stays undetected. [S14] says that malicious versions are usually detected quickly and that 24 hours will most likely prevent a bad install. The choice among 1, 3, and 7 days is a judgment, and the reversal conditions state what changes it.
- Both bots wait 3 days for npm by their own defaults. One value for pnpm and the bot keeps their pull requests installable [S6].
- A frozen install, which CI runs, re-checks every lockfile entry against the age, and a young entry fails it with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` unless `minimumReleaseAgeExclude` names the exact version [S13]. This is the exception path for an urgent security fix, and the spike shows that it covers one version only.

### Vulnerability audit

| Criterion | `pnpm audit` with a policy script | `pnpm audit` with its ignore list | osv-scanner | Dependabot alerts |
|---|---|---|---|---|
| Installed code | None, pnpm is there | None | One binary per platform, checked against a digest | None |
| A blocking severity | `--audit-level`, and the script reads the same JSON | `--audit-level` [S15] | No option in `scan source --help`, so a script is needed anyway | Not a gate |
| An exception with an expiry | A file with a date, read by the script | None. A mapping entry with a date is a parse error in `pnpm-workspace.yaml` | `effectiveUntil`, and an expired entry stops excepting [S17] | A dismissal in the user interface, no expiry, nothing in the repository |
| The policy runs on a recorded advisory [I5] | Yes, the script reads a JSON file | No, it needs the registry | Only through a script | No |
| An unreachable registry | Fails. `--ignore-registry-errors` turns it into a pass, so it is never used | Same | Fails when api.osv.dev is unreachable | Not applicable |

Findings that drive the decision:

- The audit Issue asks for the severity policy to be tested on a recorded advisory as part of `check` [I5]. No tool takes a recorded advisory, so a script that reads `pnpm audit --json` is needed whichever scanner runs. The script is the smaller change when the scanner is already installed.
- `pnpm audit` has the severity option but no expiry. osv-scanner has the expiry and no severity option. The script supplies the missing half of either, and `pnpm audit` adds no binary, no download helper, and no second advisory source.
- The template installs only development dependencies, so `--prod` would audit nothing. Development dependencies run in CI, so the audit covers all of them.
- The records on pnpm 12 warn that a scanner which reads only the first YAML document of `pnpm-lock.yaml` finds no dependencies [S16]. osv-scanner reads both documents in the spike. This is not a reason to choose it, and it is a reason to keep a failing-case check in the policy test.

### Secret scanning

| Criterion | secretlint | gitleaks | trufflehog | detect-secrets | GitHub |
|---|---|---|---|---|---|
| Obtained through the lockfile with an integrity hash | Yes, an npm package. Its release carries npm provenance | No. A binary per platform, checked against a digest | No. A binary, AGPL-3.0 | No. PyPI | Not applicable |
| Installed code | 27 packages, none with an install script | One binary | One binary | Python and its tree | None |
| Scans exactly the tracked files | Yes, from `git ls-files`, and an untracked file is not scanned | No. `dir` scans untracked files too, and `git` scans history | Needs a pipeline of `git ls-files` | Needs a pipeline of `git ls-files` | History and branches |
| Runs the same on Windows | Through Node.js, as [R3] asks for scripts | Needs a download helper per platform | Same | Needs Python | Not applicable |
| Rules | 28 in the recommended preset | 222 in the default file, with an entropy filter | Many, and its verification calls the network unless it is turned off | Plugins | Partner patterns |
| Exceptions | Allowed strings and ignore files, with no expiry | Allowlists and a baseline, with no expiry found | Comment and path exclusions | Baseline | Alert dismissal |
| Needs a feature that a plan can remove | No | No | No | No | Yes. Public free, otherwise Secret Protection [S23] |

Findings that drive the decision:

- The gate must run the same locally, in the hook, and in CI, on all three systems [R3]. secretlint is the only candidate that arrives through `pnpm install` with a hash, and it takes the tracked files and the staged files as arguments.
- gitleaks finds more. It has 222 rules against 28, and it flagged a fixture token that secretlint also flagged, with an entropy filter that skips a uniform dummy where secretlint reports it. Its cost is a binary that the repository must download per platform and check against a digest, with no tracked-files mode. This is the trade of the decision, and the reversal conditions name when it flips.
- GitHub secret scanning is free on public repositories and unavailable on a private repository of a user on the free plan [S23]. The repository setting for it reads disabled on this repository today. It is an extra layer for the owner to enable, and no check depends on it.
- The gate scans the tracked tree, not history. A secret that was committed and then removed stays in history and must be rotated, which no tree scan can tell.

### Workflow linting

| Criterion | zizmor | actionlint |
|---|---|---|
| Rejects an unpinned action | Yes, `unpinned-uses` | No |
| Rejects `write-all` permissions at job level, and a job with no permissions | Yes, `excessive-permissions` | No |
| Rejects an injection through `${{ }}` in a `run` step | Yes, `template-injection` | Yes |
| Rejects a wrong type in an expression | No | Yes |
| The real workflows pass | Yes, offline | Yes |
| Obtained | Release archive per platform, with a digest. The release is immutable [S19] | Release archive per platform, with a digest. The release is not immutable [S20] |
| Network | None with `--offline`. An online mode needs a token [S19] | None |
| Depends on the machine | No | Runs `shellcheck` when it is on `PATH`, so output differs unless `-shellcheck=` is set |

Findings that drive the decision:

- The workflow Issue asks for fixtures of an unpinned action and an over-privileged workflow [I2]. Only zizmor rejects them. actionlint rejects neither, so it cannot be the owner of that gate.
- The two overlap on one defect, the injection. The type check of expressions is a defect that only actionlint reports, and GitHub rejects such a workflow on its first run. The template accepts that gap, and the reversal conditions name when to close it.
- Neither tool is on npm. The install pages of the two list package managers, release archives, and containers, and the `zizmor` name on the registry is not found. The archive with its digest is the route that needs no tool beyond Node.js.
- The default persona reports a permission set at workflow level only when the workflow has more than one job. The pedantic persona reports it for one job too, and it fails the real workflows on unnamed jobs. The gate runs the default persona, and its fixture has two jobs or sets permissions at job level.

## Decision

| Concern | The one owner | The rule set |
|---|---|---|
| Dependency updates | Renovate, hosted app | `renovate.json` below. Dependabot alerts stay on, and Dependabot security updates and version updates are off |
| Install scripts | pnpm `allowBuilds` | An empty allowlist with `lefthook` denied |
| Minimum release age | pnpm `minimumReleaseAge` | 4320 minutes, with an exception by exact version |
| Vulnerability audit | `pnpm audit --json` and a policy script | Block `high` and `critical`, exceptions with an expiry |
| Secret scanning | secretlint 14.1.0 | The recommended preset over the tracked files |
| Workflow linting | zizmor 1.33.1 | Offline, default persona, over the tracked workflows |

### Dependency updates

`renovate.json`:

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:best-practices"],
  "timezone": "UTC",
  "schedule": ["before 6am on monday"],
  "minimumReleaseAge": "3 days",
  "prConcurrentLimit": 5,
  "prHourlyLimit": 2,
  "ignorePaths": ["fixtures/**"],
  "packageRules": [
    { "matchDepTypes": ["devDependencies"], "matchUpdateTypes": ["minor", "patch"], "groupName": "development tools" },
    { "matchManagers": ["github-actions"], "groupName": "GitHub Actions" },
    { "matchPackageNames": ["@types/node"], "allowedVersions": "<25" },
    { "matchDepTypes": ["engines"], "enabled": false }
  ]
}
```

| Item | Decision |
|---|---|
| Preset | `config:best-practices`, which pins development dependencies, pins Actions to a digest with the version comment, and runs lockfile maintenance early on Mondays [S11] |
| Cadence | Before 6 in the morning on Mondays, UTC. Updates of known vulnerabilities are not held by the schedule |
| Grouping | One pull request for the minor and patch updates of development dependencies, and one for the Actions. A major update, `packageManager`, and `devEngines.runtime` each get their own pull request |
| Cap | At most 5 open pull requests and 2 new ones per hour. A pull request for a vulnerability alert is outside the cap and the schedule, which is the default of `vulnerabilityAlerts` [S24] |
| Release age | 3 days, the value of pnpm, so a pull request never holds a version that pnpm refuses |
| Guards | `fixtures/**` is never read. `@types/node` stays below 25, the line of the consumer minimum Node.js, and moves with a person's edit of this rule when the consumer minimum moves. `engines.node` is never updated, because it is the consumer contract |
| Merging | The bot never merges and never enables auto-merge. A person reviews every pull request |
| Validation | `renovate-config-validator --no-global --strict renovate.json`, run through `pnpm dlx` with the exact package `renovate@45.35.2` in one CI job. Renovate is not a dependency of the repository, because it brings about 600 packages and four install scripts that the allowlist would have to deny |
| Not covered | `NODE_MIN` in the workflow and the digests of the downloaded tools. Renovate cannot read them without a custom manager, and the update Issue decides whether to add one [I6] |

Owner actions, which this record does not take and which the update Issue lists in its pull request [I6]:

- Install the Renovate app on this repository.
- Turn off Dependabot security updates and version updates, and keep Dependabot alerts, which the vulnerability pull requests of Renovate read [S24].
- A repository created from the template starts with no app and its own settings, so the onboarding Issue must say the same two steps.

### Install scripts

`pnpm-workspace.yaml` after the install policy Issue [I4]:

```yaml
minimumReleaseAge: 4320
allowBuilds:
  lefthook: false
```

| Item | Decision |
|---|---|
| Allowlist | Empty. No dependency may run an install script |
| Denied by name | `lefthook`, because its script writes a Git hook, and the hook is opt-in [R3] |
| A new dependency with an install script | The install fails with `ERR_PNPM_IGNORED_BUILDS`. A person reviews the script and records `true` or `false` with a reason in the same pull request |
| Settings left at their defaults | `strictDepBuilds`, `blockExoticSubdeps`, and `trustLockfile` stay at the defaults, which fail an unreviewed build, block exotic transitive sources, and re-check the lockfile [S12] [S13] |

### Minimum release age and its exception

| Item | Decision |
|---|---|
| Value | `minimumReleaseAge: 4320`, in minutes, set explicitly in `pnpm-workspace.yaml` [S13] |
| Applies to | Every install, a frozen install included, and the Renovate pull requests, which wait the same 3 days. The pull requests for a vulnerability alert wait no age, so they need the exception below |
| Exception for an urgent security fix | One entry in `minimumReleaseAgeExclude`, written as `name@version`, in the same pull request as the fix. It carries a comment with the advisory it fixes, and it matches that exact version only |
| Removal | The next dependency pull request after the version is 3 days old drops the entry, and a stale entry does no harm because it matches one old version |
| Who may use it | The repository owner, for a fix of an advisory at the blocking severity of the audit |

### Vulnerability audit

| Item | Decision |
|---|---|
| Command | `pnpm audit --json --audit-level info` includes informational advisories. It omits `--prod` because the template installs only development dependencies and they run in CI |
| Blocking severity | `high` and `critical`. `moderate`, `low`, and `info` are printed and never fail |
| Exceptions | `audit-exceptions.json` at the root, a list of objects with `id`, a GitHub advisory identifier, `reason`, and `until`, a date. An entry excepts its advisory until that date, and an entry without a reason or with an unreadable date fails the policy |
| After the date | The entry no longer excepts, so the advisory blocks again |
| Not used | `audit.ignore` of pnpm, which has no expiry, and `--ignore-registry-errors`, which turns an unreachable registry into a pass |
| Where it runs | A scheduled workflow, never on a pull request. The policy itself, tested on recorded advisories, runs in `check` [I5] |
| Recorded data | A policy test reads the fields `github_advisory_id`, `severity`, and `module_name` of `advisories` in the JSON, as the spike shows |

### Secret scanning

| Item | Decision |
|---|---|
| Tool | `secretlint@14.1.0`, a development dependency at an exact version |
| Configuration | `.secretlintrc.json` with the rule `@secretlint/secretlint-rule-preset-recommend`, which is built in |
| Scope | The files that `git ls-files -z` lists. The Issue writes the Node.js helper that passes them, so the script runs under `cmd.exe` as well as `/bin/sh` [R3] |
| Hook | The staged files, as arguments, in the opt-in hook [I3] |
| Fixtures | Assembled at test time from pieces, so no tracked file holds a literal that the scanner flags |
| Exceptions | An allowed string or an ignore entry in the tracked configuration, with a reason in the pull request. The tool has no expiry, and the reversal conditions say when that matters |
| GitHub features | Secret scanning and push protection are enabled in the repository settings by the owner as an extra layer. No check depends on them |

### Workflow linting

| Item | Decision |
|---|---|
| Tool | `zizmor` 1.33.1 |
| Mode | `--offline` and the default persona, so the result is the same on every machine and needs no token. The audits that need a token, among them `impostor-commit` and `known-vulnerable-actions`, do not run |
| Scope | The files under `.github/workflows` |
| Obtained | The release archive of the platform, with its SHA-256 digest recorded in the repository and checked before the binary runs. Platforms: macOS arm64 and x64, Linux x64 and arm64, Windows x64. Windows on ARM has no archive and is not covered |
| Fixtures | An unpinned action, a job with `permissions: write-all`, and a job with no permissions, each rejected under its own audit. A workflow-level permission is a fixture only with two jobs |
| What stays open | The type of an expression, which only actionlint reports |

### GitHub features that depend on the plan or on visibility

| Feature | Public repository | Private repository of a user on the free plan | Use in this record |
|---|---|---|---|
| Dependabot alerts | Yes | Yes | Stays on, read by Renovate. Not a gate |
| Dependabot security updates | Yes | Yes | Off, because Renovate owns updates |
| Secret scanning | Yes, free, but the setting reads disabled here | No | An extra layer, never a check |
| Push protection of the repository | Needs Secret Protection and is off by default | No | An extra layer, never a check |
| Dependency review action | Yes | Needs Code Security | Not used |
| Code scanning | Yes | Needs Code Security | Not used |
| Rulesets | Yes | Needs a paid plan | No check relies on a required status |

Every gate of this record runs from files of the repository and the pnpm registry, so it holds on every row above.

Why this one:

- The Issue that follows each concern gets a tool that its fixtures can prove: zizmor rejects the two workflow fixtures, secretlint rejects an assembled secret, the policy script rejects a recorded advisory, and pnpm refuses an unnamed install script and a young version.
- Renovate is the only bot that covers the runtime and has a validator, and the cost of its permissions is bounded by review and by read-only workflows.
- secretlint trades rules for a path that needs no download. The loss is bounded by GitHub secret scanning as a non-blocking layer and by the reversal condition.

Consequences:

- The workflow Issue writes a Node.js helper that downloads, checks, and runs the zizmor archive, and the secret Issue writes one that lists the tracked files [I2] [I3].
- The install policy Issue writes the two lines of `pnpm-workspace.yaml` above and checks that a frozen install passes in a fresh clone [I4].
- The audit Issue writes the policy script and the exceptions file, and a workflow on a schedule [I5].
- The update Issue writes `renovate.json` as above and the CI job of the validator [I6].
- An upgrade of secretlint or zizmor goes through a reviewed change, because the first changes its rules and the second its audits.

## Checks

Each check ran on 2026-12-15 through the script named in the first column. The scripts are listed in the Spike scripts section.

| Script | What it showed |
|---|---|
| `install-scripts.sh` | An empty allowlist fails the install of `lefthook@2.3.1` with `ERR_PNPM_IGNORED_BUILDS`. `false` installs without a hook, and `true` writes one |
| `release-age.sh` | With an age of 100 years, adding `is-number@7.0.0` fails with `ERR_PNPM_NO_MATURE_MATCHING_VERSION`. An exclusion of that exact version lets it in. A frozen install fails with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` once the exclusion is dropped, and the exclusion does not let `is-number@6.0.0` in |
| `install-policy.sh` | A frozen install of the tracked files passes with `minimumReleaseAge: 4320` and `lefthook: false` |
| `audit.sh` | For `lodash@4.17.20`, `pnpm audit --audit-level high` exits 1 and `--audit-level critical` exits 0 while it still prints its findings. The JSON has `advisories` with `github_advisory_id` and `severity`. `audit.ignore` with the blocking identifiers silences the run, a mapping entry with a date is a parse error, and an unreachable registry fails the run unless `--ignore-registry-errors` is given |
| `osv.sh` | osv-scanner 2.7.1 finds the advisories in the two-document lockfile of pnpm 12. `effectiveUntil` in the future excepts them, and in the past it does not. Its `scan source --help` lists no severity option |
| `secrets.sh` | secretlint exits 0 on the tracked tree, rejects an assembled GitHub token only when the file is tracked or passed by name, and the same token in an untracked file is invisible to the `git ls-files` list. gitleaks `dir .` flags the untracked file, ignores a token of uniform digits that secretlint reports, and counts 222 rules against 28 |
| `workflows.sh` | zizmor and actionlint pass the real workflows. zizmor rejects an unpinned action, `write-all` at job level, a job with no permissions, and an injection, and passes the type error. actionlint rejects the injection and the type error, and passes the other three. A workflow-level `write-all` with one job passes the default persona and fails the pedantic one |
| `renovate.sh` | The validator exits 0 on the configuration and fails on a misspelled option. The lookup on the tracked files detects `packageManager`, `devEngines.runtime`, and a pinned Action with its digest, reads no fixture manifest, leaves `engines.node` alone, keeps `@types/node` in the 24 line, and offers no update younger than 3 days. Without the two guard rules it reads the fixture and offers `@types/node` 25 or later |
| Repository settings | Read-only calls returned: public, a user-owned repository, Dependabot security updates enabled, secret scanning and push protection disabled, Dependabot alerts enabled, private vulnerability reporting disabled, no ruleset, and the default branch not protected |
| CI | The latest run of the CI workflow on the default branch succeeded in `check`, `check-min-node`, and the macOS and Windows smoke jobs |

Not verified:

- Linux and Windows runs of the spike scripts, which ran on macOS arm64 only. The Linux and Windows installs are covered by the CI run above.
- Whether the Renovate app is installed, and whether it is free for this repository.
- The pull requests of Renovate: that its update of `devEngines.runtime` rewrites the runtime entry of `pnpm-lock.yaml`, which [R2] left open, that a security pull request passes the frozen install of pnpm inside its first 3 days, and the lockfile maintenance. A lookup creates no branch.
- Whether hosted Dependabot updates `packageManager`, which the documentation does not say.
- A private repository of any plan. The table of GitHub features for private repositories comes from the documentation.
- Whether the secret scanning setting of this public repository reads disabled because it was turned off or because the interface differs from the documentation, which says it runs automatically on public repositories.
- The audit on a registry other than the public one. A private registry may lack the endpoint or the publish times.
- Detection quality beyond the fixtures. The rule counts are a proxy, and no corpus of real leaks was scanned.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| Renovate hosted | The app is not installable on the repository, costs money for it, or its permission on workflows is judged too wide | Dependabot, with the runtime pin updated by hand or by a script, and the validator replaced by a schema check |
| Renovate hosted | Dependabot documents updates of `packageManager` and `devEngines.runtime`, and a validator that CI can run | Dependabot, and the Renovate app removed |
| `@types/node` below 25 | The consumer minimum Node.js moves to a line with its own `@types/node` | The limit moved to that line by a person |
| Empty install allowlist | A dependency the template needs has an install script that cannot be skipped | `true` for that package, with the reason of its script |
| 3 days | A malicious version of a package the template uses is installed within its first 3 days, or updates are judged too slow | 7 days, or a shorter age with a longer review |
| Exceptions of the release age by exact version | An exception is needed more than a few times a year | A review of the audit level and of the age |
| `pnpm audit` as the advisory source | pnpm drops the bulk endpoint, the registry mirror lacks it, or advisories the audit misses appear in the GitHub list | osv-scanner as the source, with its expiry replacing the exceptions file |
| Blocking `high` and above | A `moderate` advisory is exploited in this kind of project | `moderate` added to the blocking severity |
| Exceptions file with an expiry | Expired entries are renewed without a new reason | A cap on the length of an entry, checked by the policy |
| secretlint | A secret type that the template's users commit is not in its 28 rules, or a missed leak is reported | gitleaks with the download helper of the workflow gate, scanning the tracked tree and the history |
| No expiry on secret exceptions | The allowed strings grow without review | A comment with a date per entry, checked by the secret Issue |
| zizmor offline | A workflow of the template needs an online audit, or a pinned Action is shown to be an impostor commit | `--offline` dropped, with a token only for the audit job |
| zizmor without actionlint | A workflow defect of expression types reaches the default branch | actionlint added by a new record |
| Public-only features unused | The template itself becomes private, or a feature becomes free for private repositories | Secret scanning, push protection, and dependency review evaluated as required checks |

## Sources

All sources were accessed on 2026-12-15.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| R1 | docs/decisions/t1-toolchain.md in this repository | not applicable | One owner per duty, the supply chain stance, `@types/node` following the consumer minimum, and `allowBuilds` for `lefthook` |
| R2 | docs/decisions/t1-runtime.md in this repository | not applicable | The pins of `packageManager` and `devEngines.runtime`, and the open question about the lockfile entry of the runtime |
| R3 | docs/decisions/t2-layout.md in this repository | not applicable | The script contract, the `workflows` and `secrets` scripts, the opt-in hook, and the helpers under `scripts` |
| R4 | docs/decisions/t4-static.md in this repository | not applicable | Fixtures kept out of the normal gates, and Markdown left unformatted |
| I1 | https://github.com/maro114510/typescript-template/issues/30 | 2026-12-15 | The Issue of this record |
| I2 | https://github.com/maro114510/typescript-template/issues/31 | 2026-12-15 | The workflow gate, with the fixtures of an unpinned action and an over-privileged workflow |
| I3 | https://github.com/maro114510/typescript-template/issues/32 | 2026-12-15 | The secret gate, with a fixture assembled at test time and the hook |
| I4 | https://github.com/maro114510/typescript-template/issues/33 | 2026-12-15 | The install policy, which writes the allowlist and the age |
| I5 | https://github.com/maro114510/typescript-template/issues/34 | 2026-12-15 | The scheduled audit and the policy tested on a recorded advisory |
| I6 | https://github.com/maro114510/typescript-template/issues/35 | 2026-12-15 | The update automation, its coverage, and its validator |
| S1 | https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference | 2026-12-15 | Dependabot groups, schedule, `open-pull-requests-limit`, and `cooldown` with its default of 3 days that skips security updates |
| S2 | https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories | 2026-12-15 | pnpm under the `npm` ecosystem and the update of an Action pinned by SHA with its comment |
| S3 | https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates | 2026-12-15 | Security updates available for all repositories |
| S4 | https://docs.renovatebot.com/modules/manager/npm/ | 2026-12-15 | The dependency types `packageManager` and `devEngines.runtime` |
| S5 | https://docs.renovatebot.com/modules/manager/github-actions/ | 2026-12-15 | The digest pin with the version comment |
| S6 | https://docs.renovatebot.com/key-concepts/minimum-release-age/ | 2026-12-15 | The wait per version, the pending status, the age of security updates, the larger-of rule with the package manager, and the buffer |
| S7 | https://docs.renovatebot.com/getting-started/installing-onboarding/ | 2026-12-15 | Installing the hosted app |
| S8 | https://docs.renovatebot.com/security-and-permissions/ | 2026-12-15 | The permissions of the hosted app |
| S9 | https://raw.githubusercontent.com/renovatebot/github-action/main/README.md | 2026-12-15 | The token of the self-hosted action |
| S10 | https://docs.renovatebot.com/config-validation/ | 2026-12-15 | `renovate-config-validator`, `--strict`, and `--no-global` |
| S11 | https://docs.renovatebot.com/presets-config/ and https://docs.renovatebot.com/presets-security/ | 2026-12-15 | What `config:best-practices` extends, and the preset `security:minimumReleaseAgeNpm`, whose value of 3 days was read in the file `dist/config/presets/internal/security.preset.js` of renovate 45.35.2 |
| S12 | https://pnpm.io/settings/build | 2026-12-15 | `allowBuilds`, `strictDepBuilds`, and a `false` entry beating `dangerouslyAllowAllBuilds` |
| S13 | https://pnpm.io/settings/dependency-resolution | 2026-12-15 | `minimumReleaseAge`, `minimumReleaseAgeExclude`, and the re-check of every lockfile entry unless `trustLockfile` |
| S14 | https://pnpm.io/supply-chain-security | 2026-12-15 | The default of 1440 minutes, the claim about detection, and the example of 10080 |
| S15 | https://pnpm.io/cli/audit | 2026-12-15 | `--audit-level`, `--json`, and `audit.ignore` |
| S16 | https://pnpm.io/lockfile | 2026-12-15 | The lockfile of pnpm 12 as two YAML documents, and the warning to scanners |
| S17 | https://google.github.io/osv-scanner/configuration/ | 2026-12-15 | `IgnoredVulns` and `effectiveUntil` |
| S18 | https://github.com/google/osv-scanner/releases/tag/v2.7.1 | 2026-12-15 | The release and the digests of its binaries |
| S19 | https://docs.zizmor.sh/audits/, https://docs.zizmor.sh/usage/, https://docs.zizmor.sh/installation/, and https://github.com/zizmorcore/zizmor/releases/tag/v1.33.1 | 2026-12-15 | The audits and their personas, the offline mode, the install routes, and the immutable release with digests |
| S20 | https://raw.githubusercontent.com/rhysd/actionlint/main/README.md, https://raw.githubusercontent.com/rhysd/actionlint/main/docs/install.md, and https://github.com/rhysd/actionlint/releases/tag/v1.7.12 | 2026-12-15 | What it checks, the install routes, and the release with digests |
| S21 | https://raw.githubusercontent.com/secretlint/secretlint/HEAD/README.md and https://github.com/secretlint/secretlint/releases | 2026-12-15 | Its rules, the built-in preset, and its use on a file list |
| S22 | https://raw.githubusercontent.com/gitleaks/gitleaks/v8.30.1/README.md, https://raw.githubusercontent.com/gitleaks/gitleaks/v8.30.1/config/gitleaks.toml, https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1, https://github.com/trufflesecurity/trufflehog/releases/tag/v3.100.1, and https://github.com/Yelp/detect-secrets/releases/tag/v1.5.0 | 2026-12-15 | The modes and default rules of gitleaks, and the licenses and release dates of the other two |
| S23 | https://docs.github.com/en/code-security/secret-scanning/enabling-secret-scanning-features/enabling-secret-scanning-for-your-repository, https://docs.github.com/en/code-security/concepts/secret-security/push-protection, https://docs.github.com/en/code-security/concepts/supply-chain-security/about-dependency-review, https://docs.github.com/en/code-security/concepts/code-scanning/about-code-scanning, and https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets | 2026-12-15 | Which repositories get each feature, and the default of push protection |
| S24 | https://docs.renovatebot.com/configuration-options/ | 2026-12-15 | The defaults of `vulnerabilityAlerts`, which ignore the caps and the schedule and wait no minimum release age |

Versions named in this record. The npm packages were each checked with `pnpm view <package>@<version> version` on 2026-12-15: `secretlint@14.1.0`, `renovate@45.35.2`, `lefthook@2.3.1`, `lodash@4.17.20`, `is-number@7.0.0`, `is-number@6.0.0`, and `pnpm@12.26.0`. The Node.js versions 26.13.0, 26.13.1, and 24.22.3 were checked against the index of nodejs.org, which is https://nodejs.org/dist/index.json. The tools that ship as binaries were each checked with the GitHub release API on the same day: `zizmor` v1.33.1, `actionlint` v1.7.12, `gitleaks` v8.30.1, `osv-scanner` v2.7.1, `trufflehog` v3.100.1, and `detect-secrets` v1.5.0.

## Spike scripts

Each script is a file in one temporary directory outside the repository, run with `bash <name>.sh`, and each sources `lib.sh` from the same directory. `REPO` is the path of the repository checkout, which a script reads through `git archive` and never writes. `renovate.sh` needs Node.js 26.13.1 or later on `PATH`.

### lib.sh

```bash
set -euo pipefail
export GIT_CONFIG_GLOBAL=/dev/null
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# fail <pattern> <command...>: passes only when the command exits non-zero and prints the pattern.
fail() {
  local pattern=$1; shift
  local out status=0
  out=$("$@" 2>&1) || status=$?
  [ "$status" -ne 0 ] || { echo "FAIL: expected a rejection from: $*"; exit 1; }
  printf '%s\n' "$out" | grep -q -- "$pattern" || { echo "FAIL: no '$pattern' in the output of: $*"; printf '%s\n' "$out"; exit 1; }
}
# fetch <owner/repo> <tag> <asset> <out>: downloads a release asset and checks it against the digest that GitHub computed for it.
fetch() {
  gh release download "$2" -R "$1" -p "$3" -O "$4"
  local want
  want=$(gh api "repos/$1/releases/tags/$2" --jq ".assets[] | select(.name==\"$3\") | .digest" | sed 's/^sha256://')
  [ -n "$want" ] && [ "$(shasum -a 256 "$4" | cut -d' ' -f1)" = "$want" ]
}
```

### install-scripts.sh

```bash
. ./lib.sh
cd "$work"
git init -q .
printf '{"name":"x","private":true,"packageManager":"pnpm@12.26.0","devDependencies":{"lefthook":"2.3.1"}}\n' > package.json
# An install script that the allowlist does not name fails the install.
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
fail ERR_PNPM_IGNORED_BUILDS pnpm install --no-frozen-lockfile
# An entry of false skips the script, and a hook is never written.
printf 'minimumReleaseAge: 0\nallowBuilds:\n  lefthook: false\n' > pnpm-workspace.yaml
rm -rf node_modules
pnpm install --no-frozen-lockfile > /dev/null
[ ! -e lefthook.yml ]
[ -z "$(ls .git/hooks | grep -v '\.sample$' || true)" ]
# An entry of true runs the script, which writes the hook. This is the case the template avoids.
printf 'minimumReleaseAge: 0\nallowBuilds:\n  lefthook: true\n' > pnpm-workspace.yaml
rm -rf node_modules
pnpm install --no-frozen-lockfile > /dev/null
[ -e .git/hooks/pre-commit ] || [ -e .git/hooks/prepare-commit-msg ]
echo "install-scripts: ok"
```

### release-age.sh

```bash
. ./lib.sh
cd "$work"
printf '{"name":"x","private":true,"packageManager":"pnpm@12.26.0"}\n' > package.json
# 52560000 minutes is 100 years, so every published version is too young, whatever day this runs.
printf 'minimumReleaseAge: 52560000\n' > pnpm-workspace.yaml
fail ERR_PNPM_NO_MATURE_MATCHING_VERSION pnpm add is-number@7.0.0
# The exception path: the exact version, named in minimumReleaseAgeExclude.
printf 'minimumReleaseAge: 52560000\nminimumReleaseAgeExclude:\n  - is-number@7.0.0\n' > pnpm-workspace.yaml
pnpm add is-number@7.0.0 --save-exact > /dev/null
# A frozen install, as CI runs it, re-checks the age of every lockfile entry, so the entry may not be dropped before the version matures.
printf 'minimumReleaseAge: 52560000\n' > pnpm-workspace.yaml
rm -rf node_modules
fail ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION pnpm install --frozen-lockfile
# The exception covers that exact version only, and another version of the package stays blocked.
printf 'minimumReleaseAge: 52560000\nminimumReleaseAgeExclude:\n  - is-number@7.0.0\n' > pnpm-workspace.yaml
pnpm install --frozen-lockfile > /dev/null
fail ERR_PNPM_NO_MATURE_MATCHING_VERSION pnpm add is-number@6.0.0
echo "release-age: ok"
```

### install-policy.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
cd "$work"
git -C "$REPO" archive HEAD | tar -x
git init -q .
# The two settings of the decision, on the tracked files of the repository.
printf 'minimumReleaseAge: 4320\nallowBuilds:\n  lefthook: false\n' > pnpm-workspace.yaml
pnpm install --frozen-lockfile > /dev/null
# The allowlist holds no entry that runs a script.
if grep -q ': true' pnpm-workspace.yaml; then exit 1; fi
echo "install-policy: ok"
```

### audit.sh

```bash
. ./lib.sh
cd "$work"
printf '{"name":"x","private":true,"packageManager":"pnpm@12.26.0","devDependencies":{"lodash":"4.17.20"}}\n' > package.json
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
pnpm install --no-frozen-lockfile > /dev/null
# lodash 4.17.20 carries advisories at moderate and high, and none at critical.
fail 'high' pnpm audit --audit-level high
pnpm audit --audit-level critical > /dev/null
# Findings below the level still print but never fail the run, so the level is the blocking severity.
pnpm audit --audit-level critical | grep -q 'vulnerabilities found'
# The JSON a policy script reads: advisories keyed by id, each with github_advisory_id and severity.
pnpm audit --json > audit.json || true
node -e '
  const { advisories } = JSON.parse(require("node:fs").readFileSync("audit.json", "utf8"));
  const all = Object.values(advisories);
  const blocking = all.filter((a) => ["high", "critical"].includes(a.severity));
  if (all.length === 0 || blocking.length === 0 || blocking.some((a) => !/^GHSA-/.test(a.github_advisory_id))) process.exit(1);
  require("node:fs").writeFileSync("blocking.txt", blocking.map((a) => "  - " + a.github_advisory_id).join("\n") + "\n");
'
# The native ignore list takes plain ids, and silences exactly them.
{ printf 'minimumReleaseAge: 0\naudit:\n  ignore:\n'; cat blocking.txt; } > pnpm-workspace.yaml
pnpm audit --audit-level high > /dev/null
# It has no field for an expiry, so a mapping entry is a parse error.
id=$(sed -n 's/^  - //p' blocking.txt | head -1)
printf 'minimumReleaseAge: 0\naudit:\n  ignore:\n    - id: %s\n      until: 2027-01-01\n' "$id" > pnpm-workspace.yaml
fail 'scalar' pnpm audit --audit-level high
# A registry that cannot be reached fails the audit unless --ignore-registry-errors is given, so that flag is never used.
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
fail 'ERR' pnpm audit --audit-level high --registry http://127.0.0.1:9/
pnpm audit --audit-level high --registry http://127.0.0.1:9/ --ignore-registry-errors > /dev/null
echo "audit: ok"
```

### osv.sh

```bash
. ./lib.sh
cd "$work"
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) asset=osv-scanner_darwin_arm64 ;;
  Linux-x86_64) asset=osv-scanner_linux_amd64 ;;
  *) echo "unsupported host"; exit 1 ;;
esac
gh release download v2.7.1 -R google/osv-scanner -p "$asset" -O osv-scanner
want=$(gh api repos/google/osv-scanner/releases/tags/v2.7.1 --jq ".assets[] | select(.name==\"$asset\") | .digest" | sed 's/^sha256://')
[ "$(shasum -a 256 osv-scanner | cut -d' ' -f1)" = "$want" ]
chmod +x osv-scanner
mkdir p
cd p
printf '{"name":"x","private":true,"packageManager":"pnpm@12.26.0","devDependencies":{"lodash":"4.17.20"}}\n' > package.json
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
pnpm install --no-frozen-lockfile > /dev/null
# The scanner reads the lockfile that pnpm 12 writes as two YAML documents, and finds the advisories.
fail GHSA-35jh-r3h4-6jhm ../osv-scanner scan source -L pnpm-lock.yaml
ids='GHSA-29mw-wpgm-hmr9 GHSA-35jh-r3h4-6jhm GHSA-r5fr-rjxr-66jc GHSA-xxjr-mmjv-4gpg'
ignores() { for i in $ids; do printf '[[IgnoredVulns]]\nid = "%s"\neffectiveUntil = %s\nreason = "spike"\n\n' "$i" "$1"; done; }
# An ignore carries an expiry natively: before it the scan passes, after it the advisories come back.
ignores 2099-01-01 > osv-scanner.toml
../osv-scanner scan source -L pnpm-lock.yaml > /dev/null 2>&1
ignores 2020-01-01 > osv-scanner.toml
fail GHSA-35jh-r3h4-6jhm ../osv-scanner scan source -L pnpm-lock.yaml
# It has no option for a blocking severity.
if ../osv-scanner scan source --help 2>&1 | grep -qi -- '--severity'; then exit 1; fi
echo "osv: ok"
```

### secrets.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
cd "$work"
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) g=darwin_arm64 ;;
  Linux-x86_64) g=linux_x64 ;;
  *) echo "unsupported host"; exit 1 ;;
esac
# A copy of the tracked files, as its own repository, with secretlint installed at an exact version.
mkdir tree
git -C "$REPO" archive HEAD | tar -x -C tree
cd tree
git init -q .
git add -A
printf '{ "rules": [ { "id": "@secretlint/secretlint-rule-preset-recommend" } ] }\n' > .secretlintrc.json
pnpm add -D secretlint@14.1.0 --save-exact > /dev/null
git add -A
scan() { git ls-files -z | xargs -0 pnpm exec secretlint; }
scan > /dev/null
# Fixtures are assembled here, so no file of the repository holds a literal secret.
body=aB3dE5gH7jK9mN1pQ3sT5vX7zA9cD1fG3hJ5
printf 'token = %s_%s\n' ghp "$body" > fixture.txt
# An untracked file is never scanned, because the file list comes from git.
scan > /dev/null
git add fixture.txt
fail GITHUB_TOKEN scan
git rm -q --cached fixture.txt
# The pre-commit form takes the staged files as arguments.
git add fixture.txt
fail GITHUB_TOKEN pnpm exec secretlint fixture.txt
git rm -q --cached fixture.txt
# gitleaks, for comparison. Its binary is checked against the digest of the release.
cd "$work"
fetch gitleaks/gitleaks v8.30.1 "gitleaks_8.30.1_$g.tar.gz" gl.tgz
mkdir gl
tar -xzf gl.tgz -C gl
G=$PWD/gl/gitleaks
[ "$("$G" version)" = "8.30.1" ]
cd tree
# gitleaks has no tracked-files mode, and its directory mode scans the untracked fixture too.
fail leaks "$G" dir . --no-banner
rm fixture.txt
"$G" dir . --no-banner > /dev/null
# Its default rule file holds 222 rules. The recommended preset of secretlint registers 28.
n=$(awk '/export const recommendedRules/{f=1;next} f&&/^\];/{exit} f&&/^ +rule/{n++} END{print n}' node_modules/.pnpm/@secretlint+core@*/node_modules/@secretlint/core/src/builtin/index.ts)
[ "$n" -eq 28 ]
[ "$(curl -s https://raw.githubusercontent.com/gitleaks/gitleaks/v8.30.1/config/gitleaks.toml | grep -c '^\[\[rules\]\]')" = 222 ]
# Both tools take a token whose body is uniform as a dummy. secretlint reports it, and gitleaks skips it, as its entropy filter says.
printf 'token = %s_%s\n' ghp "$(printf '01%.0s' $(seq 18))" > uniform.txt
git add uniform.txt
fail GITHUB_TOKEN pnpm exec secretlint uniform.txt
"$G" dir uniform.txt --no-banner > /dev/null
echo "secrets: ok"
```

### workflows.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
cd "$work"
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) z=aarch64-apple-darwin; a=darwin_arm64 ;;
  Linux-x86_64) z=x86_64-unknown-linux-gnu; a=linux_amd64 ;;
  *) echo "unsupported host"; exit 1 ;;
esac
fetch zizmorcore/zizmor v1.33.1 "zizmor-$z.tar.gz" zizmor.tgz
fetch rhysd/actionlint v1.7.12 "actionlint_1.7.12_$a.tar.gz" actionlint.tgz
mkdir bin
tar -xzf zizmor.tgz -C bin
tar -xzf actionlint.tgz -C bin
Z=$PWD/bin/zizmor; A=$PWD/bin/actionlint
[ "$("$Z" --version)" = "zizmor 1.33.1" ]
[ "$("$A" -version | head -1)" = "1.7.12" ]
# The real workflows pass both tools, and zizmor makes no network call.
mkdir -p real
git -C "$REPO" archive HEAD .github/workflows | tar -x -C real
(cd real && git init -q . && "$Z" --offline . > /dev/null && "$A" -shellcheck= > /dev/null)
# Fixtures: each is a workflow that breaks one rule.
mkdir -p fx/.github/workflows
cd fx
git init -q .
sha=3d3c42e5aac5ba805825da76410c181273ba90b1
w=.github/workflows
printf 'on: push\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n        with:\n          persist-credentials: false\n' > $w/unpinned.yml
printf 'on: push\npermissions: {}\njobs:\n  a:\n    runs-on: ubuntu-latest\n    permissions: write-all\n    steps:\n      - uses: actions/checkout@%s\n        with:\n          persist-credentials: false\n' "$sha" > $w/overprivileged.yml
printf 'on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@%s\n        with:\n          persist-credentials: false\n' "$sha" > $w/nopermissions.yml
printf 'on: pull_request\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ${{ github.event.pull_request.title }}\n' > $w/injection.yml
printf 'on: push\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"$N\"\n        env:\n          N: ${{ github.run_number.foo }}\n' > $w/type.yml
printf 'on: push\npermissions: write-all\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@%s\n        with:\n          persist-credentials: false\n' "$sha" > $w/wideworkflow.yml
cd "$work"
# zizmor rejects an unpinned action, write-all permissions, a job with no permissions, and an injection, and ignores the type error.
fail unpinned-uses "$Z" --offline fx/.github/workflows/unpinned.yml
fail excessive-permissions "$Z" --offline fx/.github/workflows/overprivileged.yml
fail excessive-permissions "$Z" --offline fx/.github/workflows/nopermissions.yml
fail template-injection "$Z" --offline fx/.github/workflows/injection.yml
"$Z" --offline fx/.github/workflows/type.yml > /dev/null
# The default persona reports workflow-level write-all permissions only when the workflow has more than one job. The pedantic persona reports it for one job too, and fails the real workflows on unnamed jobs.
"$Z" --offline fx/.github/workflows/wideworkflow.yml > /dev/null
fail excessive-permissions "$Z" --offline --persona=pedantic fx/.github/workflows/wideworkflow.yml
fail anonymous-definition "$Z" --offline --persona=pedantic real/.github/workflows/ci.yml
# actionlint rejects the injection and the type error, and passes the unpinned action and both permission fixtures.
(cd fx && fail 'untrusted' "$A" -shellcheck= .github/workflows/injection.yml)
(cd fx && fail 'must be type of' "$A" -shellcheck= .github/workflows/type.yml)
(cd fx && "$A" -shellcheck= .github/workflows/unpinned.yml .github/workflows/overprivileged.yml .github/workflows/nopermissions.yml > /dev/null)
echo "workflows: ok"
```

### renovate.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
# renovate@45.35.2 needs Node.js 26.13.1 or later, or 24.22.3 or later in the 24 line.
node -e 'const [a,b,c]=process.versions.node.split(".").map(Number); process.exit((a===26&&(b>13||(b===13&&c>=1)))||a>26||(a===24&&(b>22||(b===22&&c>=3)))?0:1)'
cd "$work"
git -C "$REPO" archive HEAD | tar -x
git init -q .
cat > renovate.json <<'JSON'
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:best-practices"],
  "timezone": "UTC",
  "schedule": ["before 6am on monday"],
  "minimumReleaseAge": "3 days",
  "prConcurrentLimit": 5,
  "prHourlyLimit": 2,
  "ignorePaths": ["fixtures/**"],
  "packageRules": [
    { "matchDepTypes": ["devDependencies"], "matchUpdateTypes": ["minor", "patch"], "groupName": "development tools" },
    { "matchManagers": ["github-actions"], "groupName": "GitHub Actions" },
    { "matchPackageNames": ["@types/node"], "allowedVersions": "<25" },
    { "matchDepTypes": ["engines"], "enabled": false }
  ]
}
JSON
git add -A
git -c user.email=a@b -c user.name=n commit -qm spike
renovate() { pnpm dlx --package=renovate@45.35.2 "$@"; }
# The official validator accepts the configuration, and rejects a misspelled option.
renovate renovate-config-validator --no-global --strict renovate.json > /dev/null 2>&1
sed 's/prConcurrentLimit/prConcurrentLimt/' renovate.json > bad.json
fail 'ERROR' renovate renovate-config-validator --no-global --strict bad.json
# A lookup against the tracked files. A token is needed for the GitHub Actions lookups only, and the lookup writes nothing.
GITHUB_COM_TOKEN=$(gh auth token) LOG_LEVEL=debug LOG_FORMAT=json renovate renovate --platform=local --dry-run=lookup > out.log 2> err.log
node -e '
const lines = require("node:fs").readFileSync("out.log", "utf8").trim().split("\n").flatMap((x) => { try { return [JSON.parse(x)]; } catch { return []; } });
const found = lines.find((x) => x.msg === "packageFiles with updates").config;
const deps = Object.entries(found).flatMap(([manager, files]) => files.flatMap((f) => f.deps.map((d) => ({ manager, file: f.packageFile, ...d }))));
const need = (ok, what) => { if (!ok) { console.error("FAIL: " + what); process.exit(1); } };
need(deps.some((d) => d.depType === "packageManager" && d.depName === "pnpm"), "packageManager is not detected");
need(deps.some((d) => d.depType === "devEngines.runtime" && d.depName === "node"), "devEngines.runtime is not detected");
need(deps.some((d) => d.manager === "github-actions" && d.depName === "actions/checkout" && d.currentDigest), "a pinned action is not detected with its digest");
need(!deps.some((d) => d.file.startsWith("fixtures/")), "a fixture manifest is read");
need(deps.filter((d) => d.depType === "engines").every((d) => d.skipReason === "disabled" && (d.updates ?? []).length === 0), "engines is not left alone");
const types = deps.find((d) => d.depName === "@types/node");
need((types.updates ?? []).every((u) => u.newValue.startsWith("24.")), "@types/node leaves the 24 line");
const day = 24 * 3600 * 1000;
const young = deps.flatMap((d) => d.updates ?? []).filter((u) => Date.now() - Date.parse(u.releaseTimestamp) < 3 * day);
need(young.length === 0, "an update is younger than 3 days");
'
# Without the two rules that guard the template, the same lookup reads the fixture manifest and offers @types/node 25 or later.
cp renovate.json kept.json
node -e '
const c = JSON.parse(require("node:fs").readFileSync("kept.json", "utf8"));
delete c.ignorePaths;
c.packageRules = c.packageRules.filter((r) => !r.allowedVersions);
require("node:fs").writeFileSync("renovate.json", JSON.stringify(c));
'
git -c user.email=a@b -c user.name=n commit -qam open
GITHUB_COM_TOKEN=$(gh auth token) LOG_LEVEL=debug LOG_FORMAT=json renovate renovate --platform=local --dry-run=lookup > open.log 2> /dev/null
node -e '
const lines = require("node:fs").readFileSync("open.log", "utf8").trim().split("\n").flatMap((x) => { try { return [JSON.parse(x)]; } catch { return []; } });
const found = lines.find((x) => x.msg === "packageFiles with updates").config;
const deps = Object.values(found).flat().flatMap((f) => f.deps.map((d) => ({ file: f.packageFile, ...d })));
const types = deps.find((d) => d.depName === "@types/node");
if (!deps.some((d) => d.file.startsWith("fixtures/")) || !(types.updates ?? []).some((u) => !u.newValue.startsWith("24."))) process.exit(1);
'
echo "renovate: ok"
```
