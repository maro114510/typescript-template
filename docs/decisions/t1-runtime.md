# T1: Runtime, package manager, and version pinning

Status: decided on 2026-12-04. The consumer minimum was revised on 2026-12-07.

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
- `require()` of an ES module is no longer experimental since Node.js 25.4.0 [S4] and 24.15.0 [S19], so from Node.js 24.15.0 a package that ships ES modules reaches CommonJS consumers with no flag and no warning.
- Node.js 26.13.0 is the first release of Node.js 26 as LTS, on 2026-10-28 [S1].
- Vite+ reads `packageManager` and defaults to pnpm when no declaration exists [S12]. Its environment management, `vp env`, belongs to the global CLI and is not included in the project-local `vite-plus` package [S18].
- `vp env` manages one Node.js runtime and one package manager, and reads the Node.js version from `.node-version` first [S18]. When both pnpm and Vite+ manage Node.js, the Vite+ guide recommends setting `runtimeOnFail` and `pmOnFail` to `ignore`, which stops pnpm from installing the pinned Node.js and from switching to the pinned pnpm [S18]. That switches off the pin mechanism this record decides on, so adopting Vite+ environment management reverses the pinning method.

The top two are Node.js with pnpm and Node.js with npm, because Bun and Deno fail the first criterion and Vite+ runs on whichever of the two is chosen.

### Consumer minimum

Consumers run the package on their own Node.js, so the minimum is compared apart from the development version. The criteria are how many supported Node.js users can install the package, how long the minimum holds without a breaking raise, and whether what the package relies on is stable on it. The candidates are the first LTS release of Node.js 26, two releases of the 24 line, and two of the 22 line. Every line below is supported on 2026-12-07 [S1].

| Criterion | 26.13.0 | 24.15.0 | 24.11.0 | 22.13.0 | 22.12.0 |
|---|---|---|---|---|---|
| What the release is | First LTS release of 26, on 2026-10-28 [S1] | First 24 release where `require()` of an ES module is no longer experimental [S19], on 2026-04-15 [S1] | First LTS release of 24, on 2025-10-28 [S1] | First 22 release where `require()` of an ES module prints no warning [S20], on 2025-01-06 [S1] | First 22 release where `require()` of an ES module needs no flag [S20], on 2024-12-02 [S1] |
| End of life of the line | 2029-04-30 [S1] | 2028-04-30 [S1] | 2028-04-30 [S1] | 2027-04-30 [S1] | 2027-04-30 [S1] |
| `require()` of an ES module | Stable [S4] | Stable [S19] | Release candidate, with no warning [S19] | Release candidate, with no warning [S20] | Release candidate, with an `ExperimentalWarning` [S20] |
| Type stripping | Stable [S3] | Stable since 24.12.0 [S21] | Enabled by default with no warning, and stable only from 24.12.0 [S21] | Behind a flag until 22.18.0, and a release candidate after it [S22] | Behind a flag until 22.18.0, and a release candidate after it [S22] |
| V8 | 14.6 [S1] | 13.6 [S1] | 13.6 [S1] | 12.4 [S1] | 12.4 [S1] |
| Spike: `require()` of an ES module prints nothing | Passed | Passed | Passed | Passed | Failed with the warning |
| Spike: the ES2025 syntax and library calls that [t1-typescript.md](t1-typescript.md) targets run | Passed | Passed | Passed | Failed. A duplicate named capture group is a syntax error | Failed. A duplicate named capture group is a syntax error |

Findings that drive the choice:

- The 22 line cannot be the minimum. Every 22 release embeds V8 12.4 [S1], which rejects ES2025 syntax at the level the TypeScript record targets, and `require()` of an ES module stays a release candidate on it [S20].
- 24.11.0 and 24.15.0 pass the same spike checks. 24.15.0 is the first 24 release on which `require()` of an ES module is stable [S19], and CommonJS consumers reach the package only through it. The minimum therefore rests on no release candidate, at the cost of the 24 releases from 24.11.0 to 24.14.1.
- 24.15.0 reaches Node.js 24 users, whom 26.13.0 drops, until 2028-04-30 [S1]. The cost is a breaking raise one year earlier than 26.13.0 needs, which ends on 2029-04-30 [S1]. The Issue ranks npm consumer compatibility first, so the reach outweighs the shorter hold.

## Spike

Both spikes run in temporary directories outside the repository, and no spike code is committed. Each script exits 0 when every check holds, and each negative check passes only when the tool rejects the stale input with the error the Results table records for it.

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
  "engines": { "node": ">=24.15.0" },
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
if OUT=$(pnpm install --frozen-lockfile 2>&1); then
  echo "frozen install accepted a stale lockfile"
  exit 1
fi
grep -q ERR_PNPM_OUTDATED_LOCKFILE <<<"$OUT" || { echo "$OUT"; exit 1; }
mv package.json.bak package.json

# 3. The consumer minimum candidates. Each one must load an ES module with require() and print nothing,
#    and run the ES2025 syntax and library calls that the TypeScript record targets.
min_check() { # Node.js version; sets RESULT and leaves the shell in the candidate's directory
  M=$(mktemp -d)
  cd "$M"
  cat > package.json <<JSON
{
  "name": "spike-min-node",
  "version": "0.0.0",
  "devEngines": {
    "runtime": { "name": "node", "version": "$1", "onFail": "download" }
  }
}
JSON
  echo 'export const ok = 1;' > m.mjs
  cat > es2025.mjs <<'JS'
const ok = new Set([1, 2]).union(new Set([3])).size === 3
  && Iterator.from([1, 2]).map((x) => x * 2).toArray().join() === "2,4"
  && /(?<y>\d{4})-\d\d|\d\d-(?<y>\d{4})/v.exec("12-2026")?.groups?.y === "2026"
  && /(?i:a)b/.test("Ab")
  && (await Promise.try(() => 1)) === 1;
if (!ok) process.exit(1);
JS
  pnpm install
  test "$(pnpm exec node -v)" = "v$1"
  RESULT="require-fail"
  if ERR=$(pnpm exec node -e "if (require('./m.mjs').ok !== 1) process.exit(1)" 2>&1) && test -z "$ERR"; then
    RESULT="require-ok"
  fi
  if pnpm exec node es2025.mjs 2>/dev/null; then RESULT="$RESULT es2025-ok"; else RESULT="$RESULT es2025-fail"; fi
}
min_check 26.13.0; test "$RESULT" = "require-ok es2025-ok"
min_check 24.11.0; test "$RESULT" = "require-ok es2025-ok"
min_check 22.13.0; test "$RESULT" = "require-ok es2025-fail"
min_check 22.12.0; test "$RESULT" = "require-fail es2025-fail"
min_check 24.15.0; test "$RESULT" = "require-ok es2025-ok"
NODE_MIN_DIR=$(dirname "$(pnpm exec node -p process.execPath)")

# 4. A CI job for the consumer minimum: install as usual, then run scripts with runtimeOnFail set to ignore,
#    so they run on the Node.js found on PATH instead of the pin.
cd "$W"
export PATH="$NODE_MIN_DIR:$PATH"
pnpm install --frozen-lockfile
test "$(pnpm run -s node-version)" = "v26.14.0"
test "$(pnpm_config_runtime_on_fail=ignore pnpm run -s node-version)" = "v24.15.0"
# That run drops the pinned Node.js from this copy of the lockfile, and a normal frozen install rejects the copy.
if grep -q "runtime:26.14.0" pnpm-lock.yaml; then
  echo "the lockfile still holds the Node pin"
  exit 1
fi
if OUT=$(pnpm install --frozen-lockfile 2>&1); then
  echo "frozen install accepted a lockfile without the Node pin"
  exit 1
fi
grep -q ERR_PNPM_OUTDATED_LOCKFILE <<<"$OUT" || { echo "$OUT"; exit 1; }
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
  "engines": { "node": ">=24.15.0" },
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
test "$(npm --version)" != "12.2.3"
if OUT=$(npm ci 2>&1); then
  echo "an npm other than the pin was accepted"
  exit 1
fi
grep -q EBADDEVENGINES <<<"$OUT" || { echo "$OUT"; exit 1; }
# A Node pin that differs from the running Node is rejected, not downloaded.
sed -i.bak 's/"version": "[0-9.]*", "onFail": "error" },$/"version": "24.0.0", "onFail": "error" },/' package.json
if OUT=$($NPM ci 2>&1); then
  echo "npm accepted a Node other than the pin"
  exit 1
fi
grep -q EBADDEVENGINES <<<"$OUT" || { echo "$OUT"; exit 1; }
```

### Results

Both scripts exited 0 on 2026-12-05, and again on 2026-12-07 after the negative checks were made to match their error texts, on macOS with the system Node.js 26.13.0. The pnpm script started from pnpm 12.17.0 on PATH, which switched to the pinned 12.26.0. After step 3 was widened to the minimum candidates and the minimum was lowered to 24.15.0, both scripts exited 0 again on 2026-12-07 under the same conditions.

| Observation | pnpm | npm |
|---|---|---|
| Install and frozen install from a lockfile | Passed | Passed with `npm install` then `npm ci` |
| TypeScript 7.0.2 runs from the installed dependency | Passed | Passed |
| Tarball packs | Passed | Passed |
| The pinned Node.js runs while the system Node.js is 26.13.0 | Yes, `pnpm exec node -v` printed v26.14.0 | No, the pin is only compared with the running Node.js and a different one fails with `EBADDEVENGINES` |
| A different package manager version | pnpm switches to the pinned version [S5] | Rejected with `EBADDEVENGINES`, and nothing installs the pinned npm |
| Pin recorded in the lockfile | Node.js `runtime:26.14.0` and pnpm `12.26.0` | Neither |
| Stale Node.js pin against the lockfile | Frozen install fails with `ERR_PNPM_OUTDATED_LOCKFILE` | Not applicable, since the lockfile holds no Node.js pin |
| Minimum candidates load an ES module with `require()` and print nothing | 26.13.0, 24.15.0, 24.11.0, and 22.13.0 passed. 22.12.0 printed an `ExperimentalWarning` | Not repeated |
| Minimum candidates run the ES2025 calls of the TypeScript record | 26.13.0, 24.15.0, and 24.11.0 passed. 22.13.0 and 22.12.0 failed with a `SyntaxError` on the duplicate named capture group | Not repeated |
| Scripts run on the Node.js on PATH for a minimum-version job | Only with `runtimeOnFail` set to `ignore`. Without it, `pnpm run` still runs the pinned 26.14.0 while Node.js 24.15.0 is first on PATH. With it, the run drops the Node.js pin from the lockfile, and a later frozen install fails with `ERR_PNPM_OUTDATED_LOCKFILE` | Not applicable |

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
| Minimum supported Node.js for consumers | 24.15.0, declared as `"engines": { "node": ">=24.15.0" }` |

Pinned values at the time of this decision:

| Field | Value | Basis |
|---|---|---|
| `packageManager` | `pnpm@12.26.0` | Latest pnpm on npm, in the pnpm 12 line that the pnpm documentation calls current [S6] |
| `devEngines.runtime.version` | `26.14.0` | Latest release of Node.js 26, an Active LTS line that is supported the longest [S1] |

These values are a snapshot and this record is not updated when they move. `package.json` and `pnpm-lock.yaml` hold the current values. The rules that pick them are the decision: the latest release of the newest Active LTS line for development, and for consumers the first release of the oldest supported LTS line that passes the minimum checks of the spike and on which `require()` of an ES module is stable.

The development version and the consumer minimum are separate on purpose. The development version follows the newest Active LTS line, so it moves when a new line is promoted. The consumer minimum stays on Node.js 24 until that line reaches end of life on 2028-04-30 [S1], so consumers see no breaking change of the minimum for the life of the line. Consumers on Node.js 22, and on Node.js 24 before 24.15.0, are not supported, as the Consumer minimum comparison shows.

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
- Type definitions for Node.js APIs should follow the consumer minimum, not the development version, so that code cannot type-check against an API the minimum lacks. [t1-typescript.md](t1-typescript.md) records that no `@types/node` release meets this, and why.
- Toolchain choices for lint, format, test, and build are outside this record. Vite+ remains a candidate for them, because it follows the `packageManager` field [S12].

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| pnpm as package manager | pnpm publishes no release for 180 days, or a pnpm release removes `packageManager` or `devEngines.runtime` with `onFail: download`, or the pinned pnpm fails to install on a CI runner for two consecutive weeks | npm, with the pin checks of `devEngines` and a separate Node.js installer |
| pnpm as package manager | npm itself installs the pinned Node.js and the pinned npm from `package.json`, so the extra tool no longer buys the pin | npm |
| Pinning method | The project adopts Vite+ environment management, `vp env`, with the `runtimeOnFail: ignore` and `pmOnFail: ignore` settings that the Vite+ guide recommends for that case [S18] | Vite+ owns the Node.js pin and the pnpm pin through `vp env pin`, and pnpm installs neither, with a new spike |
| Node.js as runtime | The template's consumers are mainly Bun or Deno users, and the missing Node.js APIs listed in [S13] and [S14] no longer apply to the template's code, and a spike of the same shape as above passes on that runtime | Bun or Deno |
| Minimum Node.js 24.15.0 | Node.js 24 reaches end of life on 2028-04-30, or a dependency raises its minimum above 24.15.0 | Raise to the release that the consumer rule in the Decision picks, in a major version of the template |
| Minimum Node.js 24.15.0 | A consumer asks in an Issue for a supported Node.js release below 24.15.0, step 3 of the pnpm spike passes on that release with `require-ok es2025-ok`, and the Node.js documentation of its line marks `require()` of an ES module stable from that release | Lower to that release, in a minor version of the template |
| Development Node.js 26.14.0 | A new Node.js line becomes Active LTS, or Node.js 26 leaves Active LTS on 2027-10-20 [S1] | The newest Active LTS line |

Adopting only the project-local `vite-plus` package for the toolchain is not a reversal, because that package does not include `vp env` [S18].

## Sources

S1 to S17 were accessed on 2026-12-04 or 2026-12-05. S1, S3, and S4 were accessed again, and S18 to S22 for the first time, on 2026-12-07. The Consumer minimum comparison cites only S1, S3, S4, and S19 to S22.

| Tag | URL | Used for |
|---|---|---|
| S1 | https://raw.githubusercontent.com/nodejs/Release/main/schedule.json, https://nodejs.org/en/about/previous-releases, and https://nodejs.org/dist/index.json | Release lines, Active LTS, Maintenance LTS, and end-of-life dates, latest Node.js 26 release, and the date and V8 version of each release |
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
| S19 | https://nodejs.org/docs/latest-v24.x/api/modules.html | `require()` of ES modules on the 24 line, no longer experimental since v24.15.0 |
| S20 | https://nodejs.org/docs/latest-v22.x/api/modules.html | `require()` of ES modules on the 22 line, unflagged since v22.12.0, no warning since v22.13.0, and still a release candidate |
| S21 | https://nodejs.org/docs/latest-v24.x/api/typescript.html | Type stripping on the 24 line, without a warning since v24.3.0 and stable since v24.12.0 |
| S22 | https://nodejs.org/docs/latest-v22.x/api/typescript.html | Type stripping on the 22 line, enabled by default since v22.18.0 and still a release candidate |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-05: `node@26.14.0`, `node@24.23.0`, `node@26.13.0`, `pnpm@12.26.0`, `npm@12.2.3`, `typescript@7.0.2`, `vite-plus@1.9.0`, `bun@1.4.5`, `deno@2.9.6`. Checked the same way on 2026-12-07: `node@24.15.0`, `node@24.14.1`, `node@24.12.0`, `node@24.11.0`, `node@24.3.0`, `node@22.18.0`, `node@22.13.0`, `node@22.12.0`.
