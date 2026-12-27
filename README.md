# typescript-template

A template for TypeScript libraries and CLIs. A repository created from it starts with formatting, linting, types, tests, CI, and supply chain checks already running, and can release a versioned tarball to GitHub Releases.

## What it supports

| Project | Support |
|---|---|
| Library, CLI | Supported. The sample is both |
| Server | Works after the steps in [the onboarding guide](docs/onboarding.md#4-fit-the-files-to-your-kind-of-project). Deployment is up to you |
| Front-end app | Out of scope |

It adds no framework, database, Docker, or monorepo layout, does not publish to the npm registry, and has no setup script.

## What you get

| Part | What holds | What does not |
|---|---|---|
| One command, `pnpm run check` | It runs every gate, locally and in CI | A red check blocks no merge until you add a branch ruleset, which a private repository on a free plan cannot have |
| Gates that are tested | For each gate except `build`, tests in this repository show that it rejects at least one representative violation | They do not show that it rejects every violation |
| Workflow check | zizmor rejects the insecure patterns it knows, such as an unpinned action | It does not find every broken workflow |
| Secret check | secretlint rejects the secret formats it knows | It does not find every secret |
| Supply chain policy | Exact versions, reviewed install scripts, a 3 day minimum release age, a daily audit, and Dependabot | |
| Release path | A release pull request, then a checked tarball on an immutable GitHub Release. It is off until you [turn it on](docs/releasing.md#turn-the-pipeline-on) | |
| Later fixes of this template | | They do not reach your repository. Note the commit it came from, and watch this repository |

## Getting started

Choose **Use this template**, then follow [the onboarding guide](docs/onboarding.md). For a repository in the SHA-256 format, [start from the guide](docs/onboarding.md#create-a-sha-256-repository) instead. It is a manual list, and it ends with your first green pull request.

To try the template first, install the pnpm version in the `packageManager` field of `package.json`, clone this repository, and run:

```bash
pnpm install --frozen-lockfile
pnpm run check
pnpm run start
```

`check` exits 0 and leaves a build, and `start` runs it. pnpm downloads the pinned Node.js itself.

For day-to-day work, read [the development guide](docs/development.md).

## Design choices

| Choice | In short |
|---|---|
| Runtime and package manager | Node.js and pnpm, pinned to exact versions in `package.json`. Consumers need Node.js 24.15.0 or later |
| Language | TypeScript 7 in strict mode, ES modules only, and no syntax that `erasableSyntaxOnly` rejects, such as an `enum` |
| Quality tools | One tool per duty: Oxfmt, Oxlint with type-aware rules, `tsc`, Vitest, Knip, and Lefthook |
| Package | One public entry, a `dist` allowlist, and a private package whose tarball is checked by installing it |
| Tests | Normal, boundary, and error cases, with 100 percent coverage on every metric and no exclusion beyond a closed list |

## License

[MIT](LICENSE)
