# typescript-template

A general-purpose TypeScript project template. A repository generated from it passes CI from its first commit, rejects broken code, types, tests, and workflows, and can cut a versioned, immutable package release through a pull request.

## Purpose and non-goals

Every new TypeScript project otherwise re-selects and rebuilds its formatter, linter, type check, tests, dependency updates, CI, and security setup. This template ships one choice for each, with the reason recorded, so that a new repository starts with the gates already running.

| It gives you | What that means |
|---|---|
| One command for every gate | `pnpm run check` runs them all, locally and in CI, in the same order |
| Gates that are proven to fail | Each gate is run against a violating fixture or recorded input, and a test asserts that it rejects it |
| Pinned tools | The runtime, the package manager, and every dev dependency are pinned to exact versions |
| A supply chain policy | Reviewed install scripts, a minimum release age, a vulnerability audit, secret scanning, and workflow linting |
| A release path | A release pull request, then a tarball attached to an immutable GitHub Release, switched off until you turn it on |

What it does not do:

- Add a framework, a database or ORM, Docker, or a monorepo layout.
- Publish to the npm registry. The package is private, and a release attaches the tarball to a GitHub Release.
- Generate a project from questions. You edit the files that name the template.

## Getting started

You need Git and pnpm. Install the pnpm version in the `packageManager` field of `package.json`. pnpm downloads the Node.js version that `devEngines.runtime` pins, so you need no separate Node.js install.

1. On the GitHub page of this repository, choose **Use this template** and create your repository.
2. Clone it and enter the directory.
3. Install the dependencies from the lockfile:

   ```bash
   pnpm install --frozen-lockfile
   ```

4. Run every gate once. It exits 0 on a fresh copy:

   ```bash
   pnpm run check
   ```

5. Create a branch, make a change, push it, and open a pull request. Give the pull request a title in the [Conventional Commits](https://www.conventionalcommits.org/) form, such as `docs: describe the project`, because a CI job rejects any other title.
6. Wait for the CI checks on the pull request. Every job passing is the first green CI. The jobs are listed in [the development guide](docs/development.md#ci-jobs).

Make the repository your own by following [the onboarding guide](docs/onboarding.md).

The first release is off until you apply the settings that [the release section of the development guide](docs/development.md#releases) lists, because a template copies files and never settings or secrets.

## Commands

Run every script with `pnpm run <name>`, and never with `npm run` or `node --run`, because only pnpm runs a script on the pinned Node.js.

"Modifies files" means the script rewrites a file under version control. The full contract, including what each script writes outside version control, is in [the layout record](docs/decisions/t2-layout.md).

| Script | What it guarantees | Modifies files | In `check` |
|---|---|---|---|
| `check` | Runs every gate marked yes in order, and stops at the first failure. Exits non-zero when any gate fails | No | Not applicable |
| `format` | Rewrites every file in the formatter's scope to the formatter's output | Yes | No |
| `format:check` | Exits non-zero when any file differs from the formatter's output, and lists it | No | Yes |
| `typecheck` | Exits non-zero on any type error, without emitting files | No | Yes |
| `strip-types` | Exits non-zero when Node.js cannot run a TypeScript file under `src` after stripping its types, such as one that holds a decorator, and names the file | No | Yes |
| `lint` | Runs the type-aware linter, and exits non-zero on any error and on any warning. Never applies a fix | No | Yes |
| `dead-code` | Exits non-zero on an unused file, export, or dependency | No | Yes |
| `workflows` | Exits non-zero on a GitHub Actions workflow that breaks the security rules | No | Yes |
| `secrets` | Exits non-zero when a file under version control holds a secret | No | Yes |
| `coverage` | Runs every test once with coverage over every source file, and exits non-zero on a failing test or any metric below 100 | No | Yes |
| `test` | Runs every test once, never in watch mode, and exits non-zero on a failing test | No | No, because `coverage` runs the same tests |
| `test:types` | Runs the type-level tests, and exits non-zero when a type expectation fails | No | Yes |
| `build` | Removes `dist`, then compiles `src` into JavaScript and declarations in `dist`. Exits non-zero on any compiler error | No | Yes |
| `pack:check` | Packs the tarball, compares its file list with the allowed list, then installs it into a temporary project and imports it. Exits non-zero on any difference or failure. Run it after `build` | No | Yes |
| `start` | Runs `dist/main.js` and prints the sample output. It does not build first, so it fails until `build` has run | No | No |
| `audit-policy` | Audits the dependencies against the live registry, and exits non-zero on a blocking advisory or an invalid exception | No | No, because a scheduled workflow runs it |
| `pr-title` | Reads one pull request title from standard input, and exits non-zero unless it follows Conventional Commits | No | No, because only the pull request workflow supplies a title |

`check` runs the gates in this order, cheapest first, with the build last so that `pack:check` finds a fresh `dist`:

```mermaid
flowchart LR
  A[format:check] --> B[typecheck] --> C[strip-types] --> D[lint] --> E[dead-code] --> F[workflows] --> G[secrets] --> H[coverage] --> I[test:types] --> J[build] --> K[pack:check]
```

## Pre-commit hook

A pre-commit hook rejects a commit that stages an unformatted file or a file that holds a secret. It is opt-in, because an automatic install would change the Git directory that every worktree shares. Installing the dependencies never installs it. CI stays the final gate.

To opt in, run this once in your clone:

```bash
pnpm exec lefthook install
```

## Design choices

Each choice has a record in `docs/decisions/` that lists the candidates, the comparison, the decision, and the conditions that would reverse it.

| Choice | In short | Record |
|---|---|---|
| Runtime and package manager | Node.js and pnpm, pinned to exact versions in `package.json`. Consumers need Node.js 24.15.0 or later | [Runtime](docs/decisions/t1-runtime.md) |
| Language | TypeScript 7 in strict mode, ES modules only, and only syntax that Node.js type stripping can erase | [TypeScript baseline](docs/decisions/t1-typescript.md) |
| Quality tools | One tool per duty: Oxfmt, Oxlint with type-aware rules, `tsc`, Vitest, Knip, and Lefthook | [Toolchain](docs/decisions/t1-toolchain.md) |
| Package | One public entry, a `dist` allowlist, and a private package whose tarball is checked by installing it | [Package contract](docs/decisions/t1-package.md) |
| Layout and scripts | One package at the root, one name per duty, and one `check` that every caller runs | [Layout and script contract](docs/decisions/t2-layout.md) |
| Tests | Normal, boundary, and error cases, with 100 percent coverage on every metric and no exclusion beyond a closed list | [Test rules](docs/decisions/t3-testing.md) |
| Static analysis | A closed list of lint rules, each with its purpose, and no second reporter for any defect | [Static analysis rules](docs/decisions/t4-static.md) |
| Supply chain | Renovate for updates, a deny-by-default install script list, a 3 day minimum release age, an audit with expiring exceptions, secretlint, and zizmor | [Supply chain](docs/decisions/t5-supply-chain.md) |
| Release | release-please opens a release pull request, and a tarball is verified, attached to a draft, then published as an immutable release | [Release](docs/decisions/t6-release.md) |
| Documents | Which documents ship, one `AGENTS.md` for AI agents, and a manual onboarding list instead of a setup script | [Documents and onboarding](docs/decisions/t7-docs.md) |

For day-to-day work, read [the development guide](docs/development.md).

## License

[MIT](LICENSE)
