# T1: Runtime, package manager, and version pinning

Status: decided on 2026-12-04.

Every external claim below carries a source tag such as [S1]. The Sources section maps each tag to a URL and the date it was accessed.

## Candidates

| Candidate | What it is | Version checked |
|---|---|---|
| Node.js with pnpm | Node.js runtime, pnpm as package manager, pnpm installs the pinned Node.js itself | Node.js 26.14.0, pnpm 12.26.0 |
| Node.js with npm | Node.js runtime, npm as package manager, npm only checks pins | Node.js 26.14.0, npm 12.2.3 |
| Vite+ | One `vp` CLI that bundles Vite, Vitest, Oxlint, Oxfmt, Rolldown, tsdown and manages Node.js and the package manager [S11] | vite-plus 1.9.0 |
| Bun | Own runtime and package manager | bun 1.4.5 |
| Deno | Own runtime with npm compatibility | deno 2.9.6 |

## Comparison

The criteria come from the Issue: npm consumer compatibility and reproducible installs outweigh raw speed.

| Criterion | Node.js with pnpm | Node.js with npm | Vite+ | Bun | Deno |
|---|---|---|---|---|---|
| Runs the code the way consumers run it | Yes, consumers install from npm and run on Node.js | Yes | Yes, vite-plus 1.9.0 requires Node.js `^22.18.0 \|\| ^24.11.0 \|\| >=26.0.0` [S16] | No, tests would run on a different runtime than consumers | No, same reason |
| Runtime support horizon | Node.js 26 is Active LTS since 2026-10-28 and reaches end of life on 2029-04-30 [S1] | Same | Same | Not applicable | Not applicable |
| Exact pin of the package manager | `packageManager` takes an exact version, and a different pnpm switches to the pinned one [S5] | `devEngines.packageManager` is checked only, with `onFail` of `warn`, `error`, or `ignore` [S8] | `vp` reads `packageManager` first, then `devEngines.packageManager` [S12] | Bun is both runtime and package manager, so pinning means pinning the runtime | Same |
| Exact pin of Node.js | `devEngines.runtime` with `onFail: download` installs it, and the exact version and checksum go into the lockfile [S5] | `devEngines.runtime` is checked only, so nothing installs the pinned version [S8] | `vp env pin` manages Node.js [S11] | Not applicable | Not applicable |
| Frozen install in CI | `pnpm install --frozen-lockfile` | `npm ci` requires a lockfile and never writes to it [S9] | Delegates to the selected package manager [S12] | Not checked | Not checked |
| Node.js API coverage | Full | Full | Full | Partial. The Bun page lists missing `Module#load`, `registerHooks`, `findPackageJSON`, and `stripTypeScriptTypes` against Node.js 26 [S13] | Partial. The Deno page says some APIs are partial and packages with native addons need a local `node_modules` [S14] |
| Package manager shipped with Node.js | pnpm is separate, installed by `pnpm/action-setup` or `pnpm/setup` [S15] | npm ships with Node.js, but the bundled npm is not the pinned one. This machine's Node.js 26.13.0 bundled npm 11.20.0, while npm 12.2.3 needs Node.js `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` [S16] | Separate global CLI | Separate | Separate |

Findings that drive the decision:

- Corepack is distributed only with Node.js before 25.0.0, so a pin that relies on Corepack does not reach Node.js 26 [S2].
- Node.js runs TypeScript files that hold only erasable syntax, and type stripping is stable since Node.js 24.12.0 and 25.2.0 [S3]. TypeScript 7.0 is the native port of the compiler [S10], and its npm package declares `engines.node` of `>=16.20.0` [S16]. Neither changes the runtime choice.
- `require()` of an ES module is no longer experimental since Node.js 25.4.0 [S4], so on Node.js 26 a package that ships ES modules reaches CommonJS consumers with no flag and no warning.
- Node.js 26.13.0 is the first release of Node.js 26 as LTS, on 2026-10-28 [S1].
- Vite+ has two parts. The project-local `vite-plus` package holds the toolchain, and environment management, `vp env`, belongs to the global CLI and is not included in that package [S18] [S19]. The package-manager detection of `vp` reads `packageManager` first and defaults to pnpm when no declaration exists [S12].
- `vp env` manages one Node.js runtime and one package manager. It reads the Node.js version from `.node-version` first and from `devEngines.runtime` second [S18]. When both pnpm and Vite+ manage Node.js, the Vite+ guide recommends setting `runtimeOnFail` and `pmOnFail` to `ignore` in `pnpm-workspace.yaml`, which stops pnpm from installing the Node.js of `devEngines.runtime` and from switching to the pnpm of `packageManager`, and can change the runtime entries in `pnpm-lock.yaml` [S18]. That switches off the pin mechanism this record decides on, so adopting Vite+ environment management reverses the pinning method, as the Reversal conditions say. No spike ran Vite+.

The top two are Node.js with pnpm and Node.js with npm, because Bun and Deno fail the first criterion and Vite+ runs on whichever of the two is chosen.

## Spike

Both spikes run in temporary directories outside the repository, and no spike code is committed. Each script exits 0 when every check holds, and the negative checks pass only when the tool rejects the stale input.

### Node.js with pnpm

```bash
set -euo pipefail
# Needs any pnpm on PATH. The packageManager field below makes it switch to the pinned version.

# 1. Pinned pnpm and Node, installed by pnpm, recorded in the lockfile.
W=$(mktemp -d)
cd "$W"
cat > package.json <<'JSON'
{
  "name": "spike-pnpm",
  "version": "0.0.0",
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "packageManager": "pnpm@12.26.0",
  "devEngines": {
    "runtime": { "name": "node", "version": "26.14.0", "onFail": "download" }
  },
  "scripts": { "node-version": "node -v" },
  "devDependencies": { "typescript": "7.0.2" }
}
JSON
pnpm install
pnpm install --frozen-lockfile
test "$(pnpm --version)" = "12.26.0"
test "$(pnpm exec node -v)" = "v26.14.0"
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
grep -q "runtime:26.14.0" pnpm-lock.yaml
grep -q "specifier: 12.26.0" pnpm-lock.yaml
pnpm pack

# 2. A Node pin changed without a lockfile update must fail a frozen install.
sed -i.bak 's/"26.14.0"/"24.23.0"/' package.json
if pnpm install --frozen-lockfile; then
  echo "frozen install accepted a stale lockfile"
  exit 1
fi
mv package.json.bak package.json

# 3. The consumer minimum: Node 26.13.0 loads an ES module with require(), with no flag and no warning.
M=$(mktemp -d)
cd "$M"
cat > package.json <<'JSON'
{
  "name": "spike-min-node",
  "version": "0.0.0",
  "devEngines": {
    "runtime": { "name": "node", "version": "26.13.0", "onFail": "download" }
  }
}
JSON
echo 'export const ok = 1;' > m.mjs
pnpm install
test "$(pnpm exec node -v)" = "v26.13.0"
ERR=$(pnpm exec node -e "if (require('./m.mjs').ok !== 1) process.exit(1)" 2>&1)
test -z "$ERR"
NODE_MIN_DIR=$(dirname "$(pnpm exec node -p process.execPath)")

# 4. A CI job for the consumer minimum: install as usual, then run scripts with runtimeOnFail set to ignore,
#    so they run on the Node.js found on PATH instead of the pin.
cd "$W"
export PATH="$NODE_MIN_DIR:$PATH"
pnpm install --frozen-lockfile
test "$(pnpm run -s node-version)" = "v26.14.0"
test "$(pnpm_config_runtime_on_fail=ignore pnpm run -s node-version)" = "v26.13.0"
# That run drops the pinned Node.js from this copy of the lockfile, and a normal frozen install rejects the copy.
! grep -q "runtime:26.14.0" pnpm-lock.yaml
if pnpm install --frozen-lockfile; then
  echo "frozen install accepted a lockfile without the Node pin"
  exit 1
fi
```

### Node.js with npm

```bash
set -euo pipefail
# Install the pinned npm outside any project, so no project manifest applies to it.
P=$(mktemp -d)
(cd "$P" && npm install --prefix "$P" npm@12.2.3)
NPM="node $P/node_modules/npm/bin/npm-cli.js"

W=$(mktemp -d)
cd "$W"
cat > package.json <<JSON
{
  "name": "spike-npm",
  "version": "0.0.0",
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "devEngines": {
    "runtime": { "name": "node", "version": "$(node -p 'process.versions.node')", "onFail": "error" },
    "packageManager": { "name": "npm", "version": "12.2.3", "onFail": "error" }
  },
  "devDependencies": { "typescript": "7.0.2" }
}
JSON
$NPM install
rm -rf node_modules
$NPM ci
test "$($NPM exec -- tsc --version)" = "Version 7.0.2"
$NPM pack

# npm only checks the pins: a different npm is rejected, and nothing installs the pinned version.
if npm ci 2>/dev/null && test "$(npm --version)" != "12.2.3"; then
  echo "an npm other than the pin was accepted"
  exit 1
fi
# A Node pin that differs from the running Node is rejected, not downloaded.
sed -i.bak 's/"version": "[0-9.]*", "onFail": "error" },$/"version": "24.0.0", "onFail": "error" },/' package.json
if $NPM ci 2>/dev/null; then
  echo "npm accepted a Node other than the pin"
  exit 1
fi
```

### Results

Both scripts exited 0 on 2026-12-05 on macOS with the system Node.js 26.13.0. The pnpm script started from pnpm 12.17.0 on PATH, which switched to the pinned 12.26.0.

| Observation | pnpm | npm |
|---|---|---|
| Install and frozen install from a lockfile | Passed | Passed with `npm install` then `npm ci` |
| TypeScript 7.0.2 runs from the installed dependency | Passed | Passed |
| Tarball packs | Passed | Passed |
| The pinned Node.js runs while the system Node.js is 26.13.0 | Yes, `pnpm exec node -v` printed v26.14.0 | No, the pin is only compared with the running Node.js and a different one fails with `EBADDEVENGINES` |
| A different package manager version | pnpm switches to the pinned version [S5] | Rejected, and nothing installs the pinned npm |
| Pin recorded in the lockfile | Node.js `runtime:26.14.0` and pnpm `12.26.0` | Neither |
| Stale Node.js pin against the lockfile | Frozen install fails with `ERR_PNPM_OUTDATED_LOCKFILE` | Not applicable, since the lockfile holds no Node.js pin |
| Consumer minimum Node.js 26.13.0 loads an ES module with `require()` and prints nothing | Passed | Not repeated |
| Scripts run on the Node.js on PATH for a minimum-version job | Only with `runtimeOnFail` set to `ignore`. Without it, `pnpm run` still runs the pinned 26.14.0 while Node.js 26.13.0 is first on PATH. With it, the run drops the Node.js pin from the lockfile, and a later frozen install fails | Not applicable |

Not verified:

- The CI behavior of `pnpm/action-setup` and `actions/setup-node`. The record relies on their documentation [S15], and the CI Issue verifies it.
- Windows and Linux, because the spikes ran on macOS only. The lockfile records the pinned Node.js for darwin, linux, linux with musl, and win32, each with its own checksum, so one lockfile serves every platform, but no install ran outside macOS.
- Vite+, Bun, and Deno were compared from documentation, and no spike ran for them.

## Decision

| Item | Decision |
|---|---|
| Runtime | Node.js |
| Package manager | pnpm |
| Pinning method | Exact versions in `package.json`: `packageManager` for pnpm and `devEngines.runtime` with `onFail: download` for Node.js. pnpm installs both, records them in `pnpm-lock.yaml`, and runs every `pnpm run` and `pnpm exec` command on the pinned Node.js. CI runs `pnpm install --frozen-lockfile` |
| Minimum supported Node.js for consumers | 26.13.0, declared as `"engines": { "node": ">=26.13.0" }` |

Pinned values at the time of this decision:

| Field | Value | Basis |
|---|---|---|
| `packageManager` | `pnpm@12.26.0` | Latest pnpm on npm, in the pnpm 12 line that the pnpm documentation calls current [S6] |
| `devEngines.runtime.version` | `26.14.0` | Latest release of Node.js 26, an Active LTS line that is supported the longest [S1] |

These values are a snapshot and this record is not updated when they move. `package.json` and `pnpm-lock.yaml` hold the current values. The rules that pick them are the decision: the latest release of the newest Active LTS line for development, and the first LTS release of a supported line for consumers.

The development version and the consumer minimum are separate on purpose. The development version follows the newest Active LTS line, so it moves when a new line is promoted. The consumer minimum stays on Node.js 26 until that line reaches end of life on 2029-04-30 [S1], so consumers see no breaking change of the minimum for the life of the line. Consumers on Node.js 22 or 24 are not supported, which is accepted in exchange for that stability.

Why this one:

- The pin works without any other tool. Corepack no longer ships with Node.js 26 [S2], and npm only checks its pins, so pnpm is the only candidate whose single manifest field installs the exact package manager and the exact Node.js.
- A frozen install fails when the Node.js pin and the lockfile disagree, so the pin and the lockfile cannot drift apart without a visible error.
- Consumers install from npm and run on Node.js, so development and test on Node.js match what consumers run.

Consequences:

- Moving to a new Node.js or pnpm version is an edit of two fields and a lockfile update.
- `engines.node` stays below the development version, so the later CI Issue must test the minimum version as well as the development version. This record does not assign that work.
- A job for the minimum version must run its scripts with `runtimeOnFail` set to `ignore`, for example through the environment variable `pnpm_config_runtime_on_fail=ignore`, and with the minimum Node.js first on PATH [S7]. Without it, `pnpm run` silently tests the pinned development version, and the minimum is never exercised. The install step of that job runs without the setting. The setting makes pnpm remove the pinned Node.js from `node_modules` and from the job's copy of `pnpm-lock.yaml`, so that job must never commit or upload its lockfile. A developer who sets it locally gets the same rewrite, and the frozen install of the regular CI job rejects such a commit.
- Only commands run through `pnpm run` or `pnpm exec` get the pinned Node.js. A bare `node`, an editor, or a Git hook started outside pnpm uses whatever Node.js is on PATH.
- A fresh install downloads the pinned Node.js from nodejs.org, so an outage there stops it. One such download failed during this spike and passed on retry. The CI Issue should cache the download, and `nodeDownloadMirrors` or `tools.node` points it at a mirror [S7].
- Renovate lists `packageManager` and `devEngines.runtime` as dependency types it updates [S17], so the pins need no manual watch. Whether its update also rewrites the runtime entry in `pnpm-lock.yaml` is unverified and belongs to the dependency update Issue.
- Type definitions for Node.js APIs should follow the consumer minimum, not the development version, so that code cannot type-check against an API the minimum lacks. The toolchain choice applies this.
- Toolchain choices for lint, format, test, and build are outside this record. Vite+ remains a candidate for them, because it follows the `packageManager` field [S12].

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| pnpm as package manager | pnpm publishes no release for 180 days, or a pnpm release removes `packageManager` or `devEngines.runtime` with `onFail: download`, or the pinned pnpm fails to install on a CI runner for two consecutive weeks | npm, with the pin checks of `devEngines` and a separate Node.js installer |
| pnpm as package manager | npm itself installs the pinned Node.js and the pinned npm from `package.json`, so the extra tool no longer buys the pin | npm |
| Pinning method | The project adopts Vite+ environment management, `vp env`, for example by committing a `.node-version` file or the `runtimeOnFail: ignore` and `pmOnFail: ignore` settings that the Vite+ guide recommends for that case [S18] | Vite+ owns the Node.js pin and the pnpm pin, written by `vp env pin`, and pnpm installs neither. pnpm stays the package manager that Vite+ runs. A new spike must first show the frozen install, the lockfile, and the job for the minimum Node.js under that policy, because the lockfile check of the Node.js pin no longer applies |
| Node.js as runtime | The template's consumers are mainly Bun or Deno users, and the missing Node.js APIs listed in [S13] and [S14] no longer apply to the template's code, and a spike of the same shape as above passes on that runtime | Bun or Deno |
| Minimum Node.js 26.13.0 | Node.js 26 reaches end of life on 2029-04-30, or a dependency raises its minimum above 26.13.0 | Raise to the first LTS release of the newest Active LTS line, in a major version of the template |
| Development Node.js 26.14.0 | A new Node.js line becomes Active LTS, or Node.js 26 leaves Active LTS on 2027-10-20 [S1] | The newest Active LTS line |

Adopting only the project-local `vite-plus` package for the toolchain is not a reversal, because that package does not include `vp env` [S18].

## Sources

S1 to S17 were accessed on 2026-12-04 or 2026-12-05, and S18 and S19 on 2026-12-07.

| Tag | URL | Used for |
|---|---|---|
| S1 | https://raw.githubusercontent.com/nodejs/Release/main/schedule.json, https://nodejs.org/en/about/previous-releases, and https://nodejs.org/dist/index.json | Release lines, Active LTS and end-of-life dates, latest Node.js 26 release |
| S2 | https://nodejs.org/docs/latest/api/corepack.html | Corepack is distributed up to but not including Node.js 25.0.0 |
| S3 | https://nodejs.org/docs/latest/api/typescript.html | Type stripping, stable since v24.12.0 and v25.2.0, erasable syntax only |
| S4 | https://nodejs.org/docs/latest/api/modules.html | `require()` of ES modules, no longer experimental since v25.4.0 |
| S5 | https://pnpm.io/package_json | `packageManager`, `devEngines.runtime`, `onFail`, and lockfile recording |
| S6 | https://pnpm.io/installation | pnpm 12 as the current line |
| S7 | https://pnpm.io/settings/cli | The `runtimeOnFail` setting that overrides `devEngines.runtime.onFail`, and the `nodeDownloadMirrors` and `tools.node` mirror settings |
| S8 | https://docs.npmjs.com/cli/v11/configuring-npm/package-json | `devEngines` fields and `onFail` values of npm |
| S9 | https://docs.npmjs.com/cli/v11/commands/npm-ci | `npm ci` needs a lockfile and never writes it |
| S10 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ | TypeScript 7.0, the native port |
| S11 | https://viteplus.dev/guide/ | What Vite+ bundles and that it manages Node.js and the package manager |
| S12 | https://viteplus.dev/guide/package-management/package-manager-selection | Detection order of the package manager, with pnpm as the default |
| S13 | https://bun.com/docs/runtime/nodejs-compat | Bun's Node.js API coverage against Node.js 26 |
| S14 | https://docs.deno.com/runtime/fundamentals/node/ | Deno's Node.js and npm compatibility caveats |
| S15 | https://github.com/pnpm/action-setup and https://github.com/actions/setup-node/blob/main/docs/advanced-usage.md | How CI installs pnpm and reads a Node.js version from `package.json` |
| S16 | https://registry.npmjs.org/pnpm, https://registry.npmjs.org/npm, https://registry.npmjs.org/vite-plus, and https://registry.npmjs.org/typescript | Latest versions and the `engines` fields of npm 12.2.3, vite-plus 1.9.0, and typescript 7.0.2 |
| S17 | https://docs.renovatebot.com/modules/manager/npm/ | Dependency types that Renovate updates in `package.json` |
| S18 | https://viteplus.dev/guide/env | `vp env` as part of the global CLI, its Node.js selection order, and the recommended `runtimeOnFail` and `pmOnFail` settings when pnpm and Vite+ both manage Node.js |
| S19 | https://viteplus.dev/guide/global-cli | The global CLI as the part that manages Node.js and package-manager versions, separate from the project-local package |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-05: `node@26.14.0`, `node@24.23.0`, `node@26.13.0`, `pnpm@12.26.0`, `npm@12.2.3`, `typescript@7.0.2`, `vite-plus@1.9.0`, `bun@1.4.5`, `deno@2.9.6`.
