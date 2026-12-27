# Releasing

A release goes out through a pull request, as a tarball attached to an immutable GitHub Release. The pipeline is off until you turn it on.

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

## Turn the pipeline on

Do these once, in this order.

1. Create a GitHub App owned by you, with write access to contents, pull requests, and issues, and install it on this repository only.
2. Store its client ID as the repository variable `RELEASE_APP_CLIENT_ID` and its private key as the repository secret `RELEASE_APP_PRIVATE_KEY`.
3. Enable immutable releases in the repository settings. Do it before the first release, because it applies to later releases only.
4. Create an [environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named `release` in the repository settings, and add yourself under **Required reviewers**. Clear **Allow administrators to bypass configured protection rules**. If you are the only reviewer, leave **Prevent self-review** off, because it would keep you from approving a release you merged.
5. Clear **Allow auto-merge** in the repository settings, so that a person merges every release pull request.
6. Set the default squash commit title to the pull request title. CI checks that title and never a commit message, so another title could land a commit that the release tool ignores.
7. Set the repository variable `RELEASE_ENABLED` to `true`, last. Any other value leaves the pipeline off.

The approval in step 4 has limits:

- A private repository on GitHub Free, Pro, or Team [cannot set a required reviewer](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers). There, and wherever step 4 is skipped, merging the release pull request publishes with no further step.
- It does not stop anyone who has the owner's credentials, an AI agent included. They can approve the release or change any of these settings.

## Choose the version

The titles of the merged pull requests choose the version. Only `feat`, `fix`, `perf`, `revert`, and a breaking change of any type release anything. A breaking change needs `!` in the title, such as `feat!: drop the old parser`.

| You want | Do this |
|---|---|
| The first release, 0.1.0 | Merge a `feat` |
| A new minor while the version is 0.x | Merge a `feat` or a breaking change. Both raise the minor |
| 1.0.0 | Merge a pull request, such as `chore: release 1.0.0`, with the line `Release-As: 1.0.0` in the body of the squash commit |
| A new major from 1.0.0 on | Merge a breaking change |

## Cut a release

1. Wait for the release workflow to open or update the release pull request. It changes `package.json`, `CHANGELOG.md`, and `.release-please-manifest.json`. Never rename it, because a renamed one stops every later release without an error.
2. Check that it is up to date with `main`, or a change is missing from the changelog. Let CI pass, review it, and merge it.
3. When the publish job waits for approval, open the workflow run, select **Review deployments**, and approve.

The publish job attaches the tarball and its checksum to the draft, downloads them again to compare, and publishes the release.

## Install a release

Add the URL of the tarball on the release page. pnpm accepts it directly:

```bash
pnpm add https://github.com/<owner>/<repository>/releases/download/v0.1.0/<name>-0.1.0.tgz
```

| Limit | What to do |
|---|---|
| A URL has no version range, so no update arrives by itself | Add the URL of the new release |
| npm 12 refuses a URL unless [`allow-remote`](https://docs.npmjs.com/cli/v12/using-npm/config#allow-remote) is set | Put `allow-remote=root` in the `.npmrc` of the consuming project |
| pnpm [refuses a URL among the dependencies of another package](https://pnpm.io/settings/dependency-resolution#blockexoticsubdeps) | Install the tarball in the project itself. Do not make a published package depend on it |
| A Git dependency, such as `github:<owner>/<repository>`, installs without `dist` and fails at import | Use the tarball |
| The URL of a private repository needs a login | Run `gh release download v0.1.0 --pattern "*.tgz"`, and add the file |

## Correct a wrong release

A published immutable release keeps its tag and files, and [its tag name can never be used again](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases), even after you delete the release. So do not delete it.

1. Edit the description of the release, and say at the top what is wrong and which version replaces it.
2. Merge a `fix`, and release the next version.

## When a release run fails

Re-run the failed jobs of that run, except where the table says otherwise. The re-run finishes the existing draft.

| Failure | What to do |
|---|---|
| `pnpm run check` fails because of the code | A re-run checks the same commit and cannot pass. Merge a `fix`, and release the next version. The draft stays unpublished |
| `Check that the tag points at the packaged commit` | Look at the tag first. The re-run passes only when the tag exists and points at the commit the package was built from |
| `Check that the release is immutable` | The release is already published, so do not re-run. When its page does not show it as immutable, select **Enable release immutability** in the repository settings, which affects later releases only |
| The draft is stuck, and re-running the failed jobs does not finish it | Recover it as below |

To recover a stuck draft:

1. Delete the draft release, and keep its tag.
2. On the merged release pull request, replace the label `autorelease: tagged` with `autorelease: pending`.
3. Re-run all jobs of the release run. GitHub [re-runs a run for 30 days](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs), which is also how long the approval waits. After that, the next push to `main` starts a new run that does the same.
