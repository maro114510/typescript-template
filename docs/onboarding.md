# Onboarding

How to make a repository created from this template its own. Do the steps in order, once, right after you create the repository.

Read this page [on GitHub](https://github.com/maro114510/typescript-template/blob/main/docs/onboarding.md), because step 5 deletes the copy in your repository.

## 1. Create the repository

1. On the GitHub page of the template, choose **Use this template** and create your repository. It uses SHA-1, the default of GitHub. For a SHA-256 repository, [copy the files instead](#create-a-sha-256-repository).
2. Note the commit it came from right away, because this command prints the newest commit of the template. No later fix reaches your repository, and with this commit you can compare. To hear about fixes, choose **Watch** on the template.

   ```bash
   git ls-remote https://github.com/maro114510/typescript-template HEAD
   ```

3. Clone your repository, enter the directory, and work on a branch.
4. Install the dependencies. You need Git and the pnpm version in the `packageManager` field of `package.json`. pnpm downloads the pinned Node.js itself.

   ```bash
   pnpm install --frozen-lockfile
   ```

### Create a SHA-256 repository

**Use this template** always creates a SHA-1 repository, and [the format cannot change later](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories#about-sha-256-repositories). GitHub offers SHA-256 as a public preview. Every gate passes in both formats, but no release has been tried from a SHA-256 repository.

Create an empty repository, copy the files of the template into a new directory, and push them. Replace `<owner>` and `your-project`:

```bash
gh repo create <owner>/your-project --public --hash-algorithm sha256
mkdir your-project
curl -L https://github.com/maro114510/typescript-template/archive/refs/heads/main.tar.gz | tar -xz --strip-components 1 -C your-project
cd your-project
git init --object-format=sha256 --initial-branch=main
git add --all
git commit -m "chore: start from the template"
git remote add origin https://github.com/<owner>/your-project.git
git push -u origin main
```

Then go on with item 2 of the list above, and skip the clone in item 3.

## 2. Delete what only the template needs

1. Delete the tests of the template's own gates, their input, and the workflow of the template's review bot:

   ```bash
   git rm -r fixtures scripts/dummy-secret.ts .github/workflows/pullfrog.yml src/gates.test.ts src/line-endings.test.ts src/node-policy.test.ts src/pack-check.test.ts src/pre-commit-hook.test.ts
   ```

2. In `knip.json`, remove `, "!fixtures/**"`.

## 3. Replace the names

| File | Edit |
|---|---|
| `package.json` | Set `name` to your package name, in lower case, such as `your-project` or `@your-account/your-project`. Set `version` to `0.0.0`. Keep `private`, which stops an accidental publish to the npm registry |
| `README.md` | Replace the whole file with a description of your project. Nothing else links to it |
| `LICENSE` | Decide the license of your project first, as [below](#choose-the-license) |
| `.github/CODEOWNERS` | Replace the owner with your account or team, which needs write access to the repository |
| `.github/ISSUE_TEMPLATE/config.yml` | In a public repository, put your account and repository in the security `url`. In a private one, set it to a private channel that your maintainers read, and replace the reporting steps in `SECURITY.md` with that channel |

### Choose the license

The template is under the MIT License, which lets anyone who receives the code use, change, and sell it. Do not pass that on by accident, above all in private or client work.

| Your project | Edit in `LICENSE` |
|---|---|
| Under the MIT License | Add a line `Copyright (c) <year> <your name>` above the existing one |
| Under other terms, or not open to anyone | Put your terms at the top. Below them, add a line such as `Parts of this project come from a template under this license:`, then keep the whole existing text |

Keep the existing copyright line and the MIT text in both cases, because the MIT License requires it for the parts that come from the template.

## 4. Fit the files to your kind of project

Only `src/index.ts`, `src/index.test.ts`, `src/index.test-d.ts`, and `src/main.ts` are the sample to replace with your code. You can replace them now or later, because the sample passes every gate.

Edit each part as the column of your kind says. When you will never publish the project as a package, the last column wins over the others.

| Part | Library | CLI | Server | Never published |
|---|---|---|---|---|
| `bin` in `package.json` | Delete | Keep. The command takes the package name without its scope | Delete, because `pack:check` runs each command in `bin` and fails when it does not end within 10 seconds | Delete |
| `start` in the `scripts` of `package.json` | Delete | Keep | Keep. It starts the server after `pnpm run build` | As your kind says |
| `src/main.ts` | Delete, and remove `"src/main.ts", ` from `vitest.config.js` | Pass the arguments to `src/index.ts` and print the result. It must answer `--help` | Start listening there, and handle requests in `src/index.ts` or another file with tests, because coverage excludes `src/main.ts` | As your kind says |
| `exports` and `files` in `package.json` | Keep | Keep | Keep | Delete |
| `pack:check` in `package.json` | Keep | Keep | Keep | Delete the script, and ` && pnpm run pack:check` at the end of `check` |
| `package` job in `.github/workflows/ci.yml` | Keep | Keep | Keep | Delete the job and the comment above it |
| Section `Releases` in `AGENTS.md` and in `docs/development.md` | Keep | Keep | Keep | Delete both |
| Release files | Keep | Keep | Keep | Run the command below |

When an export of `src/index.ts` uses a type from Node.js, such as `IncomingMessage` in a server, move `@types/node` from `devDependencies` to `dependencies` and run `pnpm install`. Otherwise `pack:check` fails because the package cannot resolve its own types.

Only for a project that is never published:

```bash
git rm .github/workflows/package.yml .github/workflows/release.yml .release-please-manifest.json release-please-config.json scripts/pack-check.ts docs/releasing.md
```

For a project that you publish, `.release-please-manifest.json` must hold `{ ".": "0.0.0" }`, and `CHANGELOG.md` must not exist. Otherwise the first release continues the version of the template.

## 5. Check and open the first pull request

1. Delete this guide, then search for leftovers. The search prints nothing when the names are replaced:

   ```bash
   git rm docs/onboarding.md
   git grep -n -i -E "typescript-template|maro114510|Atsuki Nohira" -- . ":(exclude)LICENSE"
   ```

2. Run every gate. It exits 0:

   ```bash
   pnpm install
   pnpm run format
   pnpm run check
   ```

3. Commit with a title such as `chore: make the repository its own`, and put the commit from step 1 in the message. Push, and open a pull request with the same title.
4. When every check has passed, apply the settings below, then merge.

## 6. Apply the settings

A template copies files and never settings, so apply these in your repository.

| Setting | Value |
|---|---|
| Ruleset for the default branch, with no bypass | Require a pull request. Require the status checks that ran on your first pull request. Block force pushes. Restrict deletions |
| Merge methods | Allow squash merging only, with the pull request title as the default commit title, because CI checks that title and never a commit message |
| Dependabot | Turn on alerts and security updates |
| [Private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository) | On in a public repository, because the issue chooser links to its form |
| Secret scanning and push protection | On, where your plan offers them |

Without the ruleset, a red check blocks no merge. A private repository on a free plan [cannot have one](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets), so there you have to look at the checks yourself before you merge.

To publish releases, follow [the release guide](releasing.md) next. Nothing is released until you do.
