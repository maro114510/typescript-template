# Onboarding

How to make a repository created from this template its own. A template copies files and nothing else: no history, no settings, no variables, no secrets. So a new repository still carries the template's name, owner, contacts, version, and release state, and none of its settings. This guide replaces the first and lists the second. Do the steps in order, once, right after you create the repository.

The approach is a manual list, with no setup script. The reason and the condition that would change it are in [the documents record](decisions/t7-docs.md).

## 1. Create the repository

1. On the GitHub page of the template, choose **Use this template** and create your repository. Keep the default of copying the default branch only.
2. Clone it, enter the directory, and work on a branch.
3. Install the dependencies from the lockfile:

   ```bash
   pnpm install --frozen-lockfile
   ```

## 2. Replace the names

Each row is one edit. Every value below is yours: pick it, then use it in every row that names it.

| File | Edit |
|---|---|
| `package.json` | Set `name` to your package name, in lower case, such as `your-project`, or with a scope such as `@your-account/your-project`. The package stays `private`. |
| `README.md` | Replace the heading with your package name, and rewrite the description, purpose, and non-goals to describe your project. Keep the sections you still need, such as the commands. Add a badge only with the URL of your own repository. The template ships none. |
| `LICENSE` | Add a line `Copyright (c) <year> <your name>` above the existing line, and keep the existing line and the license text. The MIT License requires its copyright notice to stay in every copy and substantial portion, so this is the only place where the template's author may remain. |
| `.github/CODEOWNERS` | Replace the owner with your account or team. The owner needs write access to the repository, and GitHub skips a line that names anyone else, so a copied owner protects nothing. |
| `.github/ISSUE_TEMPLATE/config.yml` | Replace the security `url` with `https://github.com/<your-account>/<your-repository>/security/advisories/new`, which is the private vulnerability report form of your repository. |

## 3. Reset the version and the changelog

Release-please owns these files. A manifest entry other than `0.0.0` that has no tag makes it count every commit and bump from that version, so reset them to their initial state.

| File | Initial state |
|---|---|
| `package.json` | `"version": "0.0.0"` |
| `.release-please-manifest.json` | `{ ".": "0.0.0" }` |
| `CHANGELOG.md` | Absent. Delete it when the template has released and it exists. Release-please writes it at your first release. |

Check the state:

```bash
pnpm pkg get version
git ls-files .release-please-manifest.json CHANGELOG.md
```

The first command prints `0.0.0`. The second lists only `.release-please-manifest.json`. Read that file to see `0.0.0`.

## 4. Search for leftovers

Run this in the repository root. It lists every tracked line that names the template, its owner, or its license holder, except the records in `docs/decisions` and the `LICENSE` file:

```bash
git grep -n -i -E "typescript-templat[e]|maro11451[0]|Atsuki Nohir[a]" -- . ":(exclude)docs/decisions" ":(exclude)LICENSE"
```

Brackets in the pattern keep this guide from matching its own command. Run it in a POSIX shell or in PowerShell.

The command prints nothing when the replacements are complete. Fix each line it prints, then run it again.

The two places that may still name the template are intended:

| Place | Why it stays |
|---|---|
| `docs/decisions` | The records keep the history of how the template was built, and their links keep their original targets. |
| The template author's line in `LICENSE` | The MIT License requires it, as step 2 says. |

If your account is the template's owner, the owner matches are your own. Judge them by hand and read the template's name matches as leftovers.

## 5. Run every gate and open the first pull request

```bash
pnpm run check
```

It exits 0 on a repository whose names are replaced. Commit the edits on your branch with a Conventional Commits title, such as `chore: make the repository its own`, push, and open a pull request with the same title. Every job of the [CI workflow](development.md#ci-jobs) and the `PR title` job passing is your first green CI. Merge it.

## 6. Apply the settings

A setting is not a file, so no edit above reaches it. Apply each one in your repository's settings.

| Setting | Value | Why |
|---|---|---|
| Private vulnerability reporting | On | `SECURITY.md` and the issue chooser send a reporter to the private report form, which exists only when this is on. |
| Renovate | Install the [Renovate app](https://github.com/apps/renovate) on this repository only | Renovate opens the dependency updates, and the template ships its configuration in `renovate.json`. |
| Dependabot | Turn off security updates and version updates, and leave alerts on | Renovate owns updates, and it reads the alerts to open vulnerability update pull requests. |
| Secret scanning and push protection | On, where the plan offers them | An extra layer over the `secrets` gate. No check depends on it. |
| Merge methods | Allow squash merging only | The history stays one commit per pull request, which the release tool reads. |
| Default squash commit message | Title set to the pull request title | The title check reads the pull request title and never a commit message, so a squash must use it. |
| Actions creating pull requests | Leave off | The release App creates the release pull request, and the setting stays off. |
| Ruleset for the default branch | See the next table | No file can protect a branch. |
| Immutable releases | On, before the first release | It applies to later releases only, and the release pipeline depends on it. |
| Release App, its variable and secret, and `RELEASE_ENABLED` | Set up as [the release section of the development guide](development.md#turn-the-pipeline-on) says, with `RELEASE_ENABLED` last | Without them no release job runs. A template never copies a variable or a secret. |

The ruleset for the default branch holds these rules, with no bypass for anyone:

| Rule | Value |
|---|---|
| Require a pull request before merging | On |
| Require status checks to pass | Every job of the `CI` workflow and the `PR title` job, chosen from the list GitHub offers once each has run, which step 5 does |
| Block force pushes | On |
| Restrict deletions | On |

A private repository on a free plan has no rulesets. The template's gates run on every pull request regardless, and none of them relies on a required status.
