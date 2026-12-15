# T6: Release mechanism

Status: decided on 2026-12-15.

A merged release pull request must become one tag and one immutable GitHub Release that carries the package tarball CI tested. Three facts shape the mechanism. Events created with the default workflow token start no other workflow, apart from the exceptions in [S3]. An immutable release locks its tag and assets when it is published [S1]. A repository generated from the template must never release until its owner turns the pipeline on. This record chooses the release PR tool, the versioning scheme, the token source, the order of the release steps, and the switch. The Issues that follow only write what it fixes: the check of the packed tarball [I2], the release PR workflow [I3], the attached and verified package [I4], and the first release end to end [I5].

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Four records of this repository are cited by tag: the package contract from [docs/decisions/t1-package.md](t1-package.md) as [R1], the script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [R2], the supply chain policy from [docs/decisions/t5-supply-chain.md](t5-supply-chain.md) as [R3], and the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [R4].

The artifact is the package tarball. Publishing to the npm registry is out of scope, and the package stays private [R1].

No spike code is committed, as the Issue allows. The Spike scripts section lists every command that settles a claim no document settles. Each script ran on 2026-12-15 in a temporary directory outside the repository, on macOS arm64 with Node.js 26.13.0 and pnpm 12.26.0. Each script exits 0 when every check holds, and a negative check passes only when the tool rejects the fixture with a non-zero exit and the expected text. No script writes to GitHub. Some read public releases and the commit history of this repository through the token of `gh`, and the one that needs a GitHub API answers from a local server. The Checks section lists what each returned.

## Candidates

### Release PR tool

| Candidate | What it is |
|---|---|
| release-please through its action | `googleapis/release-please-action`, which runs the release-please library. It opens and updates a release PR from Conventional Commits, and creates the tag and release when that PR is merged [S7] |
| Changesets | `@changesets/cli` with `changesets/action`. A contributor adds a changeset file that declares the bump, and the action opens a version PR [S12] |
| semantic-release | Reads Conventional Commits on every push to a release branch and releases at once, with no PR [S13] |
| Release Drafter | Drafts release notes as pull requests merge, and resolves the next version from labels or titles [S14] |
| No tool | A person edits the version, tags the commit, and creates the release by hand |

### Token for the release PR

| Candidate | What it is |
|---|---|
| `GITHUB_TOKEN` | The token of the workflow run [S3] |
| Personal access token | A token of a person, stored as a secret [S3] |
| GitHub App installation token | A short-lived token minted in the job from the private key of an App installed on the repository [S5] [S6] |

### Order of the release steps

| Candidate | What it is |
|---|---|
| Publish, then attach | Create the release as published, then upload the assets |
| Draft, attach, publish | Create a draft, upload the assets, then publish it [S1] |
| Mutable releases | Turn immutability off, so the order does not matter |

### Switch for a generated repository

| Candidate | What it is |
|---|---|
| Repository variable | A variable such as `RELEASE_ENABLED` read by the `vars` context, which is empty when the variable does not exist [S16] |
| Repository secret | The App key itself as the switch, so that a missing secret means off |
| Workflow file absent | The release workflow is added by the owner when needed |

## Comparison

The criteria come from the Issue and from earlier records: a release PR whose merge makes the release, a version that Conventional Commits decide [R4], a release created as a draft, CI on the release PR, no long-lived personal token, one owner per concern, and a configuration that a gate or a script can validate [R3].

### Release PR tool

| Criterion | release-please | Changesets | semantic-release | Release Drafter | No tool |
|---|---|---|---|---|---|
| A release PR whose merge makes the release | Yes [S7] | A version PR, and the release step is the `publish` command that targets the registry, with a mode that only pushes git tags [S12] | No. It releases on each push [S13] | No. It keeps a draft release and no PR [S14] | No |
| The next version comes from Conventional Commits | Yes [S7] | No. It comes from changeset files that a contributor writes, by design [S12] | Yes [S13] | From labels or titles, and it does not edit `package.json` [S14] | By hand |
| Creates the release as a draft | `draft` and `force-tag-creation`, observed to send the tag and then a draft release [S9] | Not found in its documentation | `draftRelease` of its GitHub plugin [S13] | The release it keeps is a draft [S14] | By hand |
| Edits `package.json` and the changelog in the PR | Yes, three files, observed on this repository | Yes | Through plugins | No | By hand |
| Config that a script can validate | A JSON schema in the package, which rejects an unknown key, observed | Not checked | Not checked | Not checked | Not applicable |

Findings that drive the decision:

- Only release-please meets the first two rows together. Changesets needs a file per change that no existing gate checks, and semantic-release has no PR to review, which the Issue requires.
- release-please creates a published release by default, which immutable releases cannot take assets after [S10]. It also has `draft`, and a draft hides its tag until publishing, so it needs `force-tag-creation` or it cannot find the previous release [S9] [S11]. The mock server run shows that with both set it creates the tag reference first and then a draft release for it.
- The action is the supported path, and its dist must equal what its sources build. v5.0.2 does not, and v5.0.3 does, as the dist check of the Checks section shows [S8].
- With no release yet, release-please takes `initial-version` and falls back to 1.0.0. A manifest entry of 0.0.0 counts as no release [S9]. The run on this repository gave 1.0.0 without the key and 0.1.0 with it.
- A release PR is opened only when a commit of a visible type exists. `feat`, `fix`, `perf`, and `revert` are visible, and `chore`, `docs`, `style`, `refactor`, `test`, `build`, and `ci` are hidden [S9].

### Token

| Criterion | `GITHUB_TOKEN` | Personal access token | GitHub App token |
|---|---|---|---|
| `pull_request` CI on the release PR | Runs in an approval-required state, and a person with write access must start it. The documentation marks this as rolling out [S3] [S4] | Runs on its own [S3] | Runs on its own [S3] |
| Events such as `release: published` start workflows | No [S3] | Yes [S3] | Yes [S3] |
| Tied to a person | No | Yes | No. The App belongs to the owner and the token to the installation |
| Lifetime of the secret | Per run | Until its expiry or revocation | The private key is long lived. Each token expires after 1 hour and is revoked when the job ends [S6] |
| Scope | The permissions of the job | The permissions of the account | The permissions of the installation, narrowed per token with `permission-` inputs [S6] |
| Needs the repository setting that lets Actions create pull requests | Yes. It reads off on this repository [S19] | No | No |
| Reaches another job | Yes | Yes | No. The token dies with its job, so each job mints its own [S6] |

Findings that drive the decision:

- The Issue states that a release PR opened with the default token gets no CI. The current documentation says more: the run exists and waits for a person to approve it, and only for `opened`, `synchronize`, and `reopened`. Either way a person must act on each push to the release PR, and the App token removes that step.
- release-please creates the PR through the API, so the App token also removes the dependency on the repository setting that lets Actions create pull requests, which reads off here [S19] [S9].
- A personal token fails the Issue. The App key is long lived too, but it is not tied to a person, it is limited to the one repository and the permissions of the installation, and the tokens it mints die in an hour.
- The write token is minted in the job that needs it. No job grants write to `GITHUB_TOKEN`, so the rule of [R2] that workflows hold `contents: read` stays whole.

### Order of the release steps

| Criterion | Publish, then attach | Draft, attach, publish | Mutable releases |
|---|---|---|---|
| Assets reach the release | No. Assets of a published immutable release cannot be added [S1] [S10] | Yes. The documentation recommends it [S1] | Yes |
| The tag and assets are locked after publishing | Yes | Yes | No |
| A release attestation exists | Yes | Yes. `gh release verify` and `gh release verify-asset` check it [S1] [S17] | No |
| The checksum can be compared before the release is visible | No | Yes, by downloading the attached tarball while the release is a draft [S17] [S21] | Yes |

The draft order is the only one that gives both the attached tarball and the lock. A release made while immutability is off stays mutable for good, because immutability applies to future releases only [S2], so the owner must enable the setting before the first release.

### Switch

| Criterion | Repository variable | Repository secret | Workflow file absent |
|---|---|---|---|
| Off by default in a generated repository | A variable of this repository is not among the things a template copies [S18], and a missing variable reads as empty [S16] | A secret is not copied either | Yes, but the workflow no longer ships |
| Readable in a job condition | Yes, `vars` is available in `jobs.<job_id>.if` [S16] | No. A secret cannot be used in `if` | Not applicable |
| Visible to the owner without opening the workflow | Yes, in the settings | No | No |
| The owner turns it on without a pull request | Yes | Yes | No |

## Decision

| Concern | Decision |
|---|---|
| Release PR tool | release-please through `googleapis/release-please-action` v5.0.3, pinned by commit, in manifest mode for the root package |
| Versioning | SemVer 2.0.0, driven by Conventional Commits, with 0.1.0 as the first version |
| Token source | A GitHub App installation token from `actions/create-github-app-token` v3.4.0, minted in each job that writes |
| Order of the steps | Draft with its tag, then attach and verify, then publish |
| Switch | The repository variable `RELEASE_ENABLED`, absent by default, on only when its value is `true` |
| Immutability | Enabled in the repository settings by the owner before the first release |

```mermaid
flowchart TD
  push["push to main"] --> gate{"RELEASE_ENABLED is true"}
  gate -- no --> stop["no job runs"]
  gate -- yes --> rp["release-please job, App token"]
  rp --> merged{"release PR merged"}
  merged -- no --> pr["release PR opened or updated, CI runs on it"]
  merged -- yes --> draft["tag and draft release created"]
  draft --> pack["package job: build and pack once, record the checksum"]
  pack --> pub["publish job, App token: upload, compare, publish"]
  pub --> rel["immutable release with its attestation"]
```

### Release PR tool and versioning

`release-please-config.json`:

```json
{
  "$schema": "https://raw.githubusercontent.com/googleapis/release-please/v17.12.0/schemas/config.json",
  "release-type": "node",
  "initial-version": "0.1.0",
  "bump-minor-pre-major": true,
  "include-component-in-tag": false,
  "draft": true,
  "force-tag-creation": true,
  "packages": {
    ".": {}
  }
}
```

`.release-please-manifest.json`:

```json
{
  ".": "0.0.0"
}
```

| Item | Decision |
|---|---|
| Action | `googleapis/release-please-action` at v5.0.3, commit `551209b7dd10cb61b2fbcdce28aa097d1e689759`, which locks release-please 17.12.0. v5.0.2 is skipped because its committed dist does not match its sources [S8] |
| Age of the pin | v5.0.3 is 1 day old on 2026-12-15, below the 3 days that Renovate waits for [R3]. A person pins it once, and Renovate takes the later updates |
| Scheme | SemVer 2.0.0 driven by Conventional Commits. `fix` is a patch, `feat` a minor, and `!` or a `BREAKING CHANGE` footer a major |
| Below 1.0.0 | `bump-minor-pre-major` makes a breaking change a minor bump, as the bump table in the Checks section shows. 1.0.0 is reached by a commit with a `Release-As: 1.0.0` footer [S9] |
| First version | `initial-version` 0.1.0 with the manifest entry 0.0.0 |
| What releases | Only `feat`, `fix`, `perf`, `revert`, and a breaking change of any type. Other types change nothing in the PR [S9] |
| Tag and name | `v<version>`, with no component in the tag, so the first tag is `v0.1.0` |
| PR title | The default `chore(main): release <version>`, which the PR title check accepts, observed |
| Files the PR changes | `package.json`, `CHANGELOG.md`, and `.release-please-manifest.json`. The lockfile does not change, because it holds no version of the root package. `check` passes with the PR applied, observed |

### Token

| Job | `GITHUB_TOKEN` | App token |
|---|---|---|
| Release PR job | No write permission | `permission-contents: write`, `permission-pull-requests: write`, `permission-issues: write`, the set that the action lists for its token [S7] |
| Package job | `contents: read` | None |
| Publish job | No write permission | `permission-contents: write` |

| Item | Decision |
|---|---|
| App | Owned by the repository owner and installed on this repository only |
| Credentials | The client ID in the variable `RELEASE_APP_CLIENT_ID` and the private key in the secret `RELEASE_APP_PRIVATE_KEY`, which are the inputs of the action [S5] [S6] |
| Personal token | None, now or as a fallback |
| The repository setting for pull requests by Actions | Stays off, because the App creates the PR |

### Draft, attach, verify, publish

| Step | Job | What happens |
|---|---|---|
| 1 | Release PR job | release-please opens or updates the PR. When the PR is merged it creates the tag reference at the merge commit, then a draft release for that tag, and outputs the tag and the commit [S9] |
| 2 | Package job | Checks out that commit, builds and packs once with the same procedure as the dry run of the pull request [I4], and records `sha256` of the tarball in a checksum file next to it |
| 3 | Publish job | Checks the tarball against the package job's checksum file and uploads both to the draft. With the App token, downloads the attached tarball into a separate directory using `gh release download` for that tag and filename [S17] [S21]. Computes SHA-256 from the downloaded bytes and stops if the download fails or the hash differs from the package job's recorded checksum |
| 4 | Publish job | Publishes the verified draft for the existing tag. With immutability enabled, publishing locks the tag and assets and creates the attestation [S1] [S20] |

| Item | Decision |
|---|---|
| One build | Only the package job builds. The publish job never rebuilds, so a changed byte cannot come from it |
| Same bytes | A tarball built twice from the same sources, in two directories and with other file times, has the same checksum, observed. The checksum of the dry run of a release PR therefore equals the one the release builds, when the tree is the same |
| Consumer check | `gh release verify <tag>` and `gh release verify-asset <tag> <file>` against the published release [S17] |

### Switch

| Item | Decision |
|---|---|
| Variable | `RELEASE_ENABLED`, a repository variable |
| Default | Absent, so the pipeline is off. The value `true` turns it on, and any other value leaves it off |
| Condition | Every job repeats `if: vars.RELEASE_ENABLED == 'true'`, so a job added later without `needs` cannot run by itself |
| This repository | No variable exists today, read from the Actions variables API |
| Generated repository | Starts without the variable, the App, or the setting, so nothing releases until the owner sets them |

### Owner actions

This record takes none of these. The Issues that follow list them in their pull requests [I3] [I5], and the onboarding Issue lists them for a generated repository [I6].

- Create the App with the three permissions and install it on this repository only.
- Store the client ID as the variable `RELEASE_APP_CLIENT_ID` and the private key as the secret `RELEASE_APP_PRIVATE_KEY`.
- Enable release immutability in the repository settings, and do it before the first release, because it applies to future releases only [S2]. It reads disabled today.
- Set `RELEASE_ENABLED` to `true`, last.

Why this one:

- release-please is the only candidate with a PR, Conventional Commits, and a draft release, and its configuration is checked by a schema and by `check` with the PR applied.
- The draft order is what GitHub recommends for immutable releases [S1], and the mock run shows release-please can produce it.
- The App token is the only source that is neither tied to a person nor needs an approval click on each push to the release PR.
- A variable is the only switch that a job condition can read and the owner can see.

Consequences:

- The release PR workflow Issue writes the first job, its gate, and its token [I3]. The package Issue writes the package and publish jobs [I4].
- A repository generated from the template carries the template's `package.json` version, `.release-please-manifest.json`, and `CHANGELOG.md`. A manifest entry other than 0.0.0 with no tag makes release-please count every commit, and bump from that version [S9]. The onboarding Issue must reset the version and the manifest to 0.0.0 and remove the changelog [I6].
- A failed attach leaves the draft and its tag, and release-please does not report that release again, because it swaps its pending label for the tagged label when it creates the draft [S9]. The package Issue must give the workflow a way to finish an existing draft [I4].
- The title check reads the pull request title and never a commit message [R4], while the squash default reads `COMMIT_OR_PR_TITLE` and uses the commit title when a pull request has a single commit [S15]. A single commit with a non-conforming message and a conforming title would reach main as a commit that release-please ignores, so the owner should set the default squash title to the pull request title.
- The workflows keep passing the workflow security gate only when the version of each action is pinned by commit and no expression of a user-controlled value reaches a `run` step [R3].
- An upgrade of release-please changes what a commit type releases, so it goes through a reviewed change, and the dist check of the Checks section is rerun for the new version of the action.

## Checks

Each check ran on 2026-12-15 through the script named in the first column. The scripts are listed in the Spike scripts section.

| Script | What it showed |
|---|---|
| `rp-config.sh` | The release-please that v5.0.3 locks is 17.12.0. The configuration passes the schema of that version, and the same configuration with a misspelled key fails it. The bump table holds: from 0.1.0 a fix gives 0.1.1, a feature 0.2.0, and a breaking change 0.2.0, and from 1.2.3 a fix gives 1.2.4, a feature 1.3.0, and a breaking change 2.0.0 |
| `rp-draft.sh` | With `draft` and `force-tag-creation`, release-please sends one request that creates `refs/tags/v0.1.0` at the commit, then one that creates the release with `draft: true` for that tag, and nothing else. A local server answered, so nothing reached GitHub |
| `rp-pr.sh` | On the real history of this repository, the PR that release-please builds with the configuration is titled `chore(main): release 0.1.0`, has a `Features` section, and changes `package.json` by its version line only, adds `CHANGELOG.md`, and changes the manifest. Without `initial-version` the same history gives 1.0.0. The title passes `pnpm run pr-title`. `pnpm run check` exits 0 with the PR and the two configuration files applied, and a one-line copy of the configuration fails `pnpm run format:check` |
| `tarball.sh` | Two copies built and packed in two directories give the same SHA-256. A rebuild after removing `dist` and resetting file times gives it again. Another version gives another one. `shasum -a 256 -c` passes the tarball and fails it after one byte is appended |
| `github-read.sh` | The release of zizmor v1.33.1 has `immutable: true`, `gh release verify` and `gh release verify-asset` exit 0 for it, and an asset with one byte appended fails with `does not contain subject`. The digest in the release API equals the SHA-256 of the downloaded asset. The commits behind the pins exist, and the release of `actions/create-github-app-token` v3.4.0 is immutable. On this repository immutable releases read `false`, the setting that lets Actions create pull requests reads `false`, squash merging is the only merge method allowed, and the squash settings read `COMMIT_OR_PR_TITLE COMMIT_MESSAGES`. The Actions variables list is empty |
| `action-dist.sh` | After `npm clean-install` and `npm run build`, the work tree of release-please-action v5.0.3 is clean. The work tree of v5.0.2 has `dist/index.js` modified |

GitHub documents creating a draft for an existing tag and publishing it with immutability enabled [S1] [S20]. The public `roam-code` v14.2.3 tag-push workflow uses the existing tag, downloads and verifies the attached draft assets, and then publishes. Its publish step succeeded. The REST release record shows the assets were uploaded during that step, before `published_at`, and reports `draft: false` and `immutable: true` [S21].

Not verified:

- Any write to GitHub. No release, tag, draft, App, token, or variable was created. The first release end to end belongs to [I5].
- The end-to-end run of this repository's workflow with its App token and the draft created by release-please. In [I5], check that the tag already points at the merge commit, that the publish job verifies the downloaded draft tarball against the package job's checksum, and that the same draft becomes immutable.
- That the release PR of an App gets CI without a click, and that the release PR of `GITHUB_TOKEN` waits for approval. Both come from the documentation, and the rollout comment of the feature file says the approval state is still rolling out [S4].
- That release-please finds the merged release PR when it is squash merged, and the behavior of a rerun after a failed attach. Both come from reading the source.
- That `gh release upload --clobber` on a draft replaces an asset.
- That a repository generated from the template starts without the variable and the secrets. The documentation lists the directory structure, files, and branches [S18].
- The spike scripts on Linux and Windows. They ran on macOS arm64 only, and the workflow of [I4] runs on Linux.
- The permission set of the App, narrowed to the inputs of the action. The documented set is taken from the README of the action [S7].

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| release-please | The end to end release of [I5] cannot publish an immutable draft that has its tag, or the project is no longer maintained | semantic-release with `draftRelease` and its own PR step, or a short workflow of our own over `gh` |
| release-please | The project wants a contributor to declare the bump in a file, or becomes a monorepo | Changesets, with a check that every PR carries a changeset |
| `force-tag-creation` | GitHub or release-please documents a draft whose tag is created at publishing without breaking the previous release lookup | The key removed |
| `bump-minor-pre-major` and 0.1.0 | The template or a generated repository declares 1.0.0 | A `Release-As: 1.0.0` commit, and the key removed after it |
| GitHub App token | The owner cannot install an App, or the documentation says that a pull request of `GITHUB_TOKEN` runs `pull_request` CI without approval and the template needs no other event from the token | `GITHUB_TOKEN` with the repository setting for pull requests turned on |
| Draft, attach, publish | GitHub lets assets be added to a published immutable release | Publish first, with the checksum check after |

## Sources

All sources were accessed on 2026-12-15.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| R1 | docs/decisions/t1-package.md in this repository | not applicable | The tarball and its contents, and the private flag |
| R2 | docs/decisions/t2-layout.md in this repository | not applicable | The script contract and the read-only workflows |
| R3 | docs/decisions/t5-supply-chain.md in this repository | not applicable | The age of a pin, the workflow security gate, and Renovate |
| R4 | docs/decisions/t1-toolchain.md in this repository | not applicable | The PR title check with commitlint |
| I1 | https://github.com/maro114510/typescript-template/issues/36 | 2026-12-15 | The Issue of this record |
| I2 | https://github.com/maro114510/typescript-template/issues/37 | 2026-12-15 | The check of the package contract from the packed tarball |
| I3 | https://github.com/maro114510/typescript-template/issues/38 | 2026-12-15 | The release PR workflow, its gate, and its token |
| I4 | https://github.com/maro114510/typescript-template/issues/39 | 2026-12-15 | The attached and verified package, and the dry run of the pull request |
| I5 | https://github.com/maro114510/typescript-template/issues/46 | 2026-12-15 | The first release end to end |
| I6 | https://github.com/maro114510/typescript-template/issues/44 | 2026-12-15 | Onboarding for generated repositories |
| S1 | https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases | 2026-12-15 | What an immutable release locks, the attestation, and the draft order |
| S2 | https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/preventing-changes-to-your-releases | 2026-12-15 | Enabling immutability in the repository settings, which applies to future releases |
| S3 | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow | 2026-12-15 | What `GITHUB_TOKEN` events start, the approval-required state, and the App or personal token alternative |
| S4 | https://github.com/github/docs/blob/main/data/features/actions-github-token-pull-request-approval.yml | 2026-12-15 | The comment that the approval-required behavior is rolling out |
| S5 | https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/making-authenticated-api-requests-with-a-github-app-in-a-github-actions-workflow | 2026-12-15 | The App, the client ID variable, the key secret, and the token step |
| S6 | https://github.com/actions/create-github-app-token/blob/v3.4.0/README.md and https://github.com/actions/create-github-app-token/releases/tag/v3.4.0 | 2026-12-15 | The 1 hour expiry, the revoke in the post step, the `permission-` inputs, and the immutable release |
| S7 | https://github.com/googleapis/release-please-action/blob/v5.0.3/README.md and https://github.com/googleapis/release-please-action/blob/v5.0.3/action.yml | 2026-12-15 | The inputs, the permissions, the note on tokens, and the runtime |
| S8 | https://github.com/googleapis/release-please-action/releases and https://github.com/googleapis/release-please-action/issues/1237 | 2026-12-15 | The releases v5.0.0 to v5.0.3, and the dist of v5.0.2 that its sources do not build |
| S9 | https://github.com/googleapis/release-please/blob/v17.12.0/docs/manifest-releaser.md, https://github.com/googleapis/release-please/blob/v17.12.0/docs/cli.md, https://github.com/googleapis/release-please/blob/v17.12.0/src/manifest.ts, https://github.com/googleapis/release-please/blob/v17.12.0/src/strategies/base.ts, https://github.com/googleapis/release-please/blob/v17.12.0/src/github-api.ts, https://github.com/googleapis/release-please/blob/v17.12.0/src/versioning-strategies/default.ts, https://github.com/googleapis/release-please/blob/v17.12.0/src/github.ts, and https://github.com/googleapis/release-please/blob/v17.12.0/src/util/filter-commits.ts | 2026-12-15 | `draft` and `force-tag-creation`, the manifest entry 0.0.0 as no release, the initial version of 1.0.0, the tag created before the release, the swap of the labels, the `Release-As` footer, and the hidden commit types |
| S10 | https://github.com/googleapis/release-please/issues/2872 | 2026-12-15 | A published release by default blocks the assets of immutable releases |
| S11 | https://github.com/googleapis/release-please/issues/1650 | 2026-12-15 | A draft makes the next run miss the previous release |
| S12 | https://changesets.dev/guide/technical-decisions, https://github.com/changesets/action/blob/v2.1.2/README.md, and https://changesets.dev/guide/automating | 2026-12-15 | Intent files instead of commits, the version PR, and the git tags only mode |
| S13 | https://github.com/semantic-release/semantic-release/blob/v26.0.2/README.md and https://github.com/semantic-release/github/blob/v13.0.0/README.md | 2026-12-15 | The release on each push, and `draftRelease` |
| S14 | https://github.com/release-drafter/release-drafter/blob/v7.11.0/README.md | 2026-12-15 | Draft release notes, and the resolver of the next version |
| S15 | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests | 2026-12-15 | The default squash message and its single-commit rule |
| S16 | https://docs.github.com/en/actions/reference/workflows-and-actions/contexts | 2026-12-15 | `vars` in the condition of a job, and a missing property as an empty string |
| S17 | https://cli.github.com/manual/gh_release_verify, https://cli.github.com/manual/gh_release_verify-asset, and https://cli.github.com/manual/gh_release_download | 2026-12-15 | The two verify commands and downloading a release asset by tag and filename |
| S18 | https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template | 2026-12-15 | What a repository generated from a template starts with |
| S19 | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository | 2026-12-15 | The setting that lets Actions create and approve pull requests |
| S20 | https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository#creating-a-release and https://docs.github.com/en/rest/releases/releases#update-a-release | 2026-12-15 | Choosing an existing tag for a draft and publishing the draft for that tag |
| S21 | https://github.com/Cranot/roam-code/blob/v14.2.3/.github/workflows/publish.yml, https://github.com/Cranot/roam-code/actions/runs/45677955809/job/139435077447, and https://api.github.com/repos/Cranot/roam-code/releases/tags/v14.2.3 | 2026-12-15 | Successful existing-tag publication as an immutable release after downloading and verifying draft assets |

Versions named in this record. The npm packages were each checked with `pnpm view <package>@<version> version` on 2026-12-15: `release-please@17.12.0`, `ajv@8.17.1`, `pnpm@12.26.0`, `@changesets/cli@3.2.0`, `semantic-release@26.0.2`, and `@semantic-release/github@13.0.0`. The tags of the actions were each checked with the GitHub tag reference API on the same day: `googleapis/release-please-action` v5.0.3 and v5.0.2, `actions/create-github-app-token` v3.4.0, `changesets/action` v2.1.2, `release-drafter/release-drafter` v7.11.0, and `zizmorcore/zizmor` v1.33.1. The Node.js version 26.13.0 was checked against the index of nodejs.org, which is https://nodejs.org/dist/index.json.

## Spike scripts

Each script is a file in one temporary directory outside the repository, run with `bash <name>.sh`, and each sources `lib.sh` from the same directory. The whole set runs with `for s in rp-config rp-draft rp-pr tarball github-read action-dist; do bash $s.sh; done`. `REPO` is the path of the repository checkout, which a script reads through `git archive` and never writes. `gh` must be logged in, and it is used for reads only.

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
# rp_install <dir>: installs the release-please that the action v5.0.3 locks, and ajv for the schema check.
rp_install() {
  mkdir -p "$1"
  (cd "$1" && git init -q . \
    && printf '{"name":"x","private":true,"packageManager":"pnpm@12.26.0"}\n' > package.json \
    && printf 'minimumReleaseAge: 4320\n' > pnpm-workspace.yaml \
    && pnpm add release-please@17.12.0 ajv@8.17.1 --save-exact > /dev/null)
}
# write_config <dir>: the two files of the decision.
write_config() {
  cat > "$1/release-please-config.json" <<'JSON'
{
  "$schema": "https://raw.githubusercontent.com/googleapis/release-please/v17.12.0/schemas/config.json",
  "release-type": "node",
  "initial-version": "0.1.0",
  "bump-minor-pre-major": true,
  "include-component-in-tag": false,
  "draft": true,
  "force-tag-creation": true,
  "packages": {
    ".": {}
  }
}
JSON
  printf '{\n  ".": "0.0.0"\n}\n' > "$1/.release-please-manifest.json"
}
```

### rp-config.sh

```bash
. ./lib.sh
rp_install "$work/rp"
cd "$work/rp"
write_config "$work"
# The library is the version that the action v5.0.3 locks.
[ "$(node -p "require('release-please/package.json').version")" = "17.12.0" ]
[ "$(curl -s https://raw.githubusercontent.com/googleapis/release-please-action/v5.0.3/package-lock.json | node -e '
  const l = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  console.log(l.packages["node_modules/release-please"].version);')" = "17.12.0" ]
# The configuration passes the schema of that version, and a misspelled key fails it, because the schema forbids unknown keys.
cat > check-schema.cjs <<'JS'
const fs = require('node:fs');
const Ajv = require('ajv');
const schema = JSON.parse(fs.readFileSync('node_modules/release-please/schemas/config.json', 'utf8'));
const validate = new Ajv({ strict: false, validateFormats: false }).compile(schema);
const config = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ok = validate(config);
const bad = validate({ ...config, draftt: true });
if (!ok || bad) { console.error('schema check failed', ok, bad); process.exit(1); }
JS
node check-schema.cjs "$work/release-please-config.json"
# The bump table: a fix, a feature, and a breaking change, before and after 1.0.0.
cat > bump.cjs <<'JS'
const { Version } = require('release-please/build/src/version');
const { DefaultVersioningStrategy } = require('release-please/build/src/versioning-strategies/default');
const commit = (type, breaking) => ({ sha: 'a', message: type, type, scope: null, bareMessage: 'x', notes: breaking ? [{ title: 'BREAKING CHANGE', text: 'x' }] : [], references: [], breaking: !!breaking });
const strategy = new DefaultVersioningStrategy({ bumpMinorPreMajor: true });
const expected = [
  ['0.1.0', commit('fix'), '0.1.1'],
  ['0.1.0', commit('feat'), '0.2.0'],
  ['0.1.0', commit('feat', true), '0.2.0'],
  ['1.2.3', commit('fix'), '1.2.4'],
  ['1.2.3', commit('feat'), '1.3.0'],
  ['1.2.3', commit('feat', true), '2.0.0'],
];
(async () => {
  for (const [from, c, to] of expected) {
    const got = (await strategy.bump(Version.parse(from), [c])).toString();
    if (got !== to) { console.error(`${from} ${c.type} breaking=${c.breaking}: got ${got}, want ${to}`); process.exit(1); }
  }
})();
JS
node bump.cjs
echo "rp-config: ok"
```

### rp-draft.sh

```bash
. ./lib.sh
rp_install "$work/rp"
cd "$work/rp"
# A local server stands in for the GitHub API, so the run writes nothing to GitHub. It records what release-please sends when it creates a release as a draft with force-tag-creation.
cat > draft.cjs <<'JS'
const http = require('node:http');
const { GitHub } = require('release-please');
const { TagName } = require('release-please/build/src/util/tag-name');
const { Version } = require('release-please/build/src/version');
const calls = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    calls.push(`${req.method} ${req.url} ${body}`);
    res.setHeader('content-type', 'application/json');
    res.statusCode = req.url.endsWith('/git/refs') || req.url.endsWith('/releases') ? 201 : 404;
    res.end(req.url.endsWith('/releases')
      ? JSON.stringify({ id: 1, name: 'v0.1.0', tag_name: 'v0.1.0', target_commitish: 'abc', body: 'notes', html_url: 'http://x', draft: JSON.parse(body).draft, upload_url: 'http://x' })
      : '{}');
  });
});
server.listen(0, '127.0.0.1', async () => {
  const apiUrl = `http://127.0.0.1:${server.address().port}`;
  const github = await GitHub.create({ owner: 'o', repo: 'r', defaultBranch: 'main', token: 'fake', apiUrl, graphqlUrl: apiUrl });
  const tag = new TagName(Version.parse('0.1.0'), undefined, '-', true);
  const out = await github.createRelease({ name: 'v0.1.0', tag, sha: 'abc', notes: 'notes' }, { draft: true, forceTag: true });
  server.close();
  const [first, second, ...rest] = calls;
  const ok = rest.length === 0 && out.draft === true
    && first === 'POST /repos/o/r/git/refs {"ref":"refs/tags/v0.1.0","sha":"abc"}'
    && second.startsWith('POST /repos/o/r/releases ') && second.includes('"draft":true') && second.includes('"tag_name":"v0.1.0"');
  if (!ok) { console.error(calls.join('\n')); process.exit(1); }
});
JS
node draft.cjs
echo "rp-draft: ok"
```

### rp-pr.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
rp_install "$work/rp"
tree="$work/tree"
mkdir "$tree"
git -C "$REPO" archive HEAD | tar -x -C "$tree"
cd "$tree"
git init -q .
write_config "$tree"
git add -A
git -c user.name=spike -c user.email=spike@example.com -c commit.gpgsign=false commit -q -m "chore: baseline"
# release-please reads the commits of the real repository through the API, read only, and the two configuration files from the copy. Nothing is written to GitHub.
cat > "$work/rp/pr.cjs" <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const { GitHub, Manifest } = require('release-please');
const tree = process.env.TREE;
// buildPr(config): the pull requests that release-please would open on main, with the given configuration file and the manifest of the copy.
const buildPr = async (config) => {
  const github = await GitHub.create({ owner: 'maro114510', repo: 'typescript-template', defaultBranch: 'main', token: process.env.GH_TOKEN });
  const original = github.getFileContentsOnBranch.bind(github);
  github.getFileContentsOnBranch = async (file, branch) => {
    if (file !== 'release-please-config.json' && file !== '.release-please-manifest.json') return original(file, branch);
    const text = file === 'release-please-config.json' ? config : fs.readFileSync(path.join(tree, file), 'utf8');
    return { sha: 'local', mode: '100644', content: Buffer.from(text).toString('base64'), parsedContent: text };
  };
  return (await Manifest.fromManifest(github, 'main')).buildPullRequests([], []);
};
(async () => {
  const config = fs.readFileSync(path.join(tree, 'release-please-config.json'), 'utf8');
  const [pr, ...others] = await buildPr(config);
  if (others.length !== 0 || pr.title.toString() !== 'chore(main): release 0.1.0' || pr.version.toString() !== '0.1.0' || !pr.headRefName.startsWith('release-please--branches--main') || !pr.body.toString().includes('### Features')) {
    console.error('unexpected release PR', others.length, pr.title.toString(), pr.version.toString(), pr.headRefName);
    process.exit(1);
  }
  // The control: without initial-version, the same history gives 1.0.0.
  const withoutInitial = JSON.parse(config);
  delete withoutInitial['initial-version'];
  const [control] = await buildPr(JSON.stringify(withoutInitial));
  if (control.version.toString() !== '1.0.0') { console.error('control gave', control.version.toString()); process.exit(1); }
  fs.writeFileSync(path.join(tree, 'pr-title.txt'), pr.title.toString() + '\n');
  for (const update of pr.updates) {
    const file = path.join(tree, update.path);
    const exists = fs.existsSync(file);
    if (!exists && !update.createIfMissing) continue;
    fs.writeFileSync(file, update.updater.updateContent(exists ? fs.readFileSync(file, 'utf8') : undefined));
  }
})().catch((e) => { console.error(e); process.exit(1); });
JS
(cd "$work/rp" && GH_TOKEN=$(gh auth token) TREE="$tree" node pr.cjs > /dev/null)
mv pr-title.txt "$work/pr-title.txt"
# The release PR changes three files, and package.json changes by its version line only. The lockfile is untouched.
[ "$(git status --porcelain | sort | tr '\n' '|')" = " M .release-please-manifest.json| M package.json|?? CHANGELOG.md|" ]
[ "$(git diff -U0 package.json | grep '^[-+] ' | tr -d ' ' | tr '\n' '|')" = '-"version":"0.0.0",|+"version":"0.1.0",|' ]
grep -q '^## 0.1.0 ' CHANGELOG.md
# The title passes the PR title check, and the whole check passes with the release PR applied.
pnpm install --frozen-lockfile > /dev/null
pnpm run pr-title < "$work/pr-title.txt" > /dev/null
git add -A
pnpm run check > "$work/check.log" 2>&1 || { tail -40 "$work/check.log"; exit 1; }
# The format gate does read the configuration file: a one-line copy of it fails.
node -e 'const f = "release-please-config.json"; const fs = require("node:fs"); fs.writeFileSync(f, JSON.stringify(JSON.parse(fs.readFileSync(f, "utf8"))) + "\n")'
fail 'release-please-config.json' pnpm run format:check
echo "rp-pr: ok"
```

### tarball.sh

```bash
. ./lib.sh
: "${REPO:?set REPO to the repository checkout}"
# Two copies of the tracked files, each installed, built, and packed in its own directory.
for d in a b; do
  mkdir "$work/$d"
  git -C "$REPO" archive HEAD | tar -x -C "$work/$d"
  (cd "$work/$d" && git init -q . && pnpm install --frozen-lockfile > /dev/null && pnpm run build > /dev/null && pnpm pack --out "$work/$d.tgz" > /dev/null)
done
sum() { shasum -a 256 "$1" | cut -d' ' -f1; }
# The same sources give the same bytes in another directory.
[ "$(sum "$work/a.tgz")" = "$(sum "$work/b.tgz")" ]
# A rebuild with other modification times gives the same bytes too, so a checksum recorded in CI names the tarball that a later build makes.
sleep 2
(cd "$work/b" && touch -t 202001010000 package.json && rm -rf dist && pnpm run build > /dev/null && touch -t 202001010000 dist/*.js && pnpm pack --out "$work/b2.tgz" > /dev/null)
[ "$(sum "$work/a.tgz")" = "$(sum "$work/b2.tgz")" ]
# Another version is another tarball, so the checksum belongs to one release.
(cd "$work/b" && sed -i.bak 's/"version": "0.0.0"/"version": "0.1.0"/' package.json && rm package.json.bak && pnpm pack --out "$work/b3.tgz" > /dev/null)
[ "$(sum "$work/a.tgz")" != "$(sum "$work/b3.tgz")" ]
# The checksum file is checked by name. An unchanged tarball passes, and a changed one fails.
cd "$work"
cp a.tgz pkg.tgz
shasum -a 256 pkg.tgz > pkg.tgz.sha256
shasum -a 256 -c pkg.tgz.sha256 > /dev/null
printf 'x' >> pkg.tgz
fail 'FAILED' shasum -a 256 -c pkg.tgz.sha256
echo "tarball: ok"
```

### github-read.sh

```bash
. ./lib.sh
# Every call reads. Nothing is written to GitHub.
# An immutable release has the flag, a verifiable attestation, and assets that verify by digest. A changed asset is rejected.
[ "$(gh api repos/zizmorcore/zizmor/releases/tags/v1.33.1 --jq '.immutable')" = "true" ]
gh release verify v1.33.1 -R zizmorcore/zizmor > /dev/null
cd "$work"
gh release download v1.33.1 -R zizmorcore/zizmor -p 'zizmor-x86_64-unknown-linux-gnu.tar.gz' -O asset.tgz
gh release verify-asset v1.33.1 asset.tgz -R zizmorcore/zizmor > /dev/null
# Compare the published asset's REST digest with the downloaded bytes.
want=$(gh api repos/zizmorcore/zizmor/releases/tags/v1.33.1 --jq '.assets[] | select(.name=="zizmor-x86_64-unknown-linux-gnu.tar.gz") | .digest')
[ "$want" = "sha256:$(shasum -a 256 asset.tgz | cut -d' ' -f1)" ]
printf 'x' >> asset.tgz
fail 'does not contain subject' gh release verify-asset v1.33.1 asset.tgz -R zizmorcore/zizmor
# The pins that the release workflow names exist, and the token action's release is immutable.
[ "$(gh api repos/googleapis/release-please-action/git/ref/tags/v5.0.3 --jq '.object.sha')" = "551209b7dd10cb61b2fbcdce28aa097d1e689759" ]
[ "$(gh api repos/actions/create-github-app-token/git/ref/tags/v3.4.0 --jq '.object.sha')" = "f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc" ]
[ "$(gh api repos/actions/create-github-app-token/releases/tags/v3.4.0 --jq '.immutable')" = "true" ]
# The settings of this repository that the decision depends on.
gh api repos/maro114510/typescript-template/immutable-releases --jq '.enabled' | tee immutable.txt
gh api repos/maro114510/typescript-template/actions/permissions/workflow --jq '.can_approve_pull_request_reviews' | tee approve.txt
gh api repos/maro114510/typescript-template --jq '[.squash_merge_commit_title, .squash_merge_commit_message] | join(" ")' | tee squash.txt
[ "$(gh api repos/maro114510/typescript-template --jq '[.allow_squash_merge, .allow_merge_commit, .allow_rebase_merge] | join(" ")')" = "true false false" ]
echo "github-read: ok"
```

### action-dist.sh

```bash
. ./lib.sh
# The action runs the dist that it commits, so the dist must be what its sources build. v5.0.2 is the control that fails.
check() {
  git clone -q --depth 1 --branch "$1" https://github.com/googleapis/release-please-action "$work/$1" 2> /dev/null
  (cd "$work/$1" && npm clean-install --ignore-scripts > /dev/null 2>&1 && npm run build > /dev/null 2>&1 && git status --porcelain)
}
[ -z "$(check v5.0.3)" ]
[ "$(check v5.0.2)" = " M dist/index.js" ]
echo "action-dist: ok"
```
