# T2: Project layout and script contract

Status: decided on 2026-12-11. The mechanism of `strip-types` was corrected on 2026-12-25.

Local runs, CI, the pre-commit hook, and AI agents all call the same script names. This record fixes the layout of the single package, the names of its scripts, and what each script guarantees, before any script is written. It decides names and guarantees, not tool options: each gate's Issue writes the command, inside the guarantee this record sets.

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Four records of this repository are cited by tag: the runtime, package manager, and pinning rules from [docs/decisions/t1-runtime.md](t1-runtime.md) as [T1], the compiler and its settings from [docs/decisions/t1-typescript.md](t1-typescript.md) as [T2], the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [T3], and the artifact and consumer contract from [docs/decisions/t1-package.md](t1-package.md) as [T4].

No spike was run for this record, as the Issue allows. Every behavior it relies on is either documented by a source below or already shown by a spike of [T1] to [T4].

## Candidates

### Package layout

| Candidate | What it is |
|---|---|
| One package at the repository root | One `package.json` at the root. `pnpm-workspace.yaml` holds settings only and has no `packages` field, so the root package is the only project [S1] |
| A workspace with the library in a subdirectory | A root that only holds tools, and the library under `packages/` |

### Entry point for `start`

[T4] fixes the library entry: `src/index.ts`, built to `dist/index.js` and `dist/index.d.ts`, and exported as `.`. The sample also needs a command that runs and prints, for the start script.

| Candidate | What it is |
|---|---|
| A separate run entry | `src/main.ts` imports from `./index.ts` and prints. The build emits `dist/main.js`, and `start` runs it |
| A guard in the library entry | `src/index.ts` prints only when Node.js runs it directly, and `start` runs `dist/index.js` |
| Inline code in the script | `start` runs `node -e` with code that imports `dist/index.js` and prints |

### How `check` runs the gates

| Candidate | What it is |
|---|---|
| One `&&` chain | `check` lists each gate by name, joined by `&&`, as in `pnpm run format:check && pnpm run typecheck && ...` |
| A regex selector | Every gate is named with one prefix, and `check` runs `pnpm run --sequential --no-bail "/^<prefix>/"` [S3] |
| A Node.js runner file | `check` runs a file that starts each gate, collects every result, and exits non-zero when any failed |
| One CI step per gate | The workflow runs each gate as its own step, and no `check` script exists |

### Script names

| Candidate | What it is |
|---|---|
| One name per duty, and a suffix for a mode | `format` and `format:check`, `test` and `test:types`, and a plain name for every other gate |
| A `check:` prefix on every gate | `check:format`, `check:lint`, and so on, with `check` running all of them |

## Comparison

The criteria come from the Issue: one name per duty that every caller uses, each gate runnable on its own, one aggregate that fails when any gate fails, and a statement of whether each script modifies files.

### Package layout

| Criterion | One package at the root | Workspace |
|---|---|---|
| Matches the Epic | Yes. The Epic leaves monorepo support out of scope [I1] | No |
| Matches [T4] | Yes. `files`, `exports`, and the build paths are written for the root | No. Every path of [T4] moves into a subdirectory |
| Where scripts run | The root, the only `package.json` | The root and the package, so a name can mean two things |

### Entry point for `start`

| Criterion | Separate run entry | Guard in the library entry | Inline code |
|---|---|---|---|
| Importing the library prints nothing | Yes. `index.ts` has no side effect | Yes, while the guard holds. The guard itself is code in the public entry | Yes |
| The command is readable in review | Yes, a file path | Yes | No. The code sits in a quoted string inside JSON, and a script runs under `cmd.exe` on Windows and `/bin/sh` elsewhere [S2], which quote differently |
| What ships | `dist/main.js` and its declaration also ship, because `files` is `["dist"]` [T4]. `exports` does not list it, so no consumer can import it [T4] | Nothing extra | Nothing extra |
| Runs the built output, as the sample Issue asks [I2] | Yes | Yes | Yes |

### How `check` runs the gates

| Criterion | `&&` chain | Regex selector | Runner file | One CI step per gate |
|---|---|---|---|---|
| Exits non-zero when any gate fails | Yes. Under `/bin/sh` an `&&` list stops at the first failure and returns its status [S4]. `cmd.exe` stops the same way [S5] | Yes, with `--no-bail` it exits with `ERR_PNPM_RUN_FAILED` and lists every failed script [S3] | Yes, as written | Yes, on CI only |
| Reports every failing gate in one run | No, it stops at the first | Yes [S3] | Yes | Yes |
| Order of the gates | The order written | Lexicographic by name [S3], so names decide the order | The order written | The order of the steps |
| Behavior moved by a pnpm upgrade | No, the chain is shell syntax | Yes. Matched scripts began to run concurrently in pnpm 12.2.0 [S3], and `--sequential` is needed to keep them apart | No | No |
| Same invocation locally and on CI | Yes | Yes | Yes | No. Local runs and CI would list the gates in two places |
| Code to maintain | One line | One line, and a naming rule | A file and its tests | A workflow per gate |

### Script names

| Criterion | One name per duty | `check:` prefix |
|---|---|---|
| Matches the names that [T3] spiked | Yes: `format`, `lint`, `typecheck`, `test`, `coverage`, `dead-code`, `build`, and `pr-title` | No, every name changes |
| A name says whether the script modifies files | Yes. `format` writes and `format:check` does not | Yes |
| Needed by the chosen `check` | No. The `&&` chain names each gate | Only for the regex selector |

Findings that drive the decision:

- pnpm runs a script named `pre<name>` before `<name>` and `post<name>` after it, because `enablePrePostScripts` defaults to true [S2]. A script with such a name runs although no caller named it, so no script may take one.
- pnpm runs scripts under `cmd.exe` on Windows and `/bin/sh` everywhere else [S2]. `&&` behaves the same in both [S4] [S5]. Shell syntax beyond it, such as a variable assignment before a command, fails on Windows unless pnpm's shell emulator is turned on [S2].
- `node --run` runs scripts without pnpm and ignores the shell emulator [S2]. [T1] records that only `pnpm run` and `pnpm exec` use the pinned Node.js. So every caller runs a script through `pnpm run`.
- `vitest` without `run` enters watch mode in an interactive terminal and falls back to a single run only on CI or without a TTY [S6]. A test script without `run` would hang an agent's terminal and pass on CI.
- Oxfmt writes files in place by default, and `--check` reports without writing [S7]. Oxlint applies fixes only with `--fix`, and exits non-zero on a warning only with `--deny-warnings` [S8]. Each guarantee below therefore depends on a flag that the gate's Issue must pass.
- `lefthook install` writes the configured hooks into Git's hooks [S9]. The pre-commit Issue forbids any script in the package manifest that writes into `.git/hooks` [I4]. The spike of [T3] has a `hooks:install` script, so this record removes it from the script set.
- `node --check` on a TypeScript file is no decorator gate, although [T3] names it. In this repository, whose package type is `module`, it exits 0 on Node.js 26.14.0 and 24.15.0 for a file that has an `import` and a decorator, and for one that has an `import` and a plain syntax error. `stripTypeScriptTypes` alone accepts a decorator on both versions too. `node --check` on its output, read as an ES module, rejects a decorator with and without an `import` and accepts a valid file on both versions. This was observed on 2026-12-25.

## Decision

### Layout

| Item | Decision |
|---|---|
| Package | One package at the repository root, with one `package.json`. No workspace: `pnpm-workspace.yaml` holds settings only, such as `allowBuilds` from [T3], and never a `packages` field |
| Library entry | `src/index.ts`, built to `dist/index.js` and `dist/index.d.ts`, exported as `.`, as [T4] says. Importing it has no side effect |
| Run entry | `src/main.ts`, built to `dist/main.js`. It imports the library from `./index.ts` and prints the sample's output. It is not listed in `exports`, so it is not part of the consumer contract |
| Source | Everything the build compiles sits under `src`. The test record decides where tests sit, and the build already excludes test files under `src` [T4] |
| Build output | `dist`, removed and rebuilt by `build` as [T4] says. Git ignores it, and it is never committed |
| Coverage output | `coverage`, written by `coverage`. Git ignores it |
| Tool configuration | One file per tool at the root, as [T3] chose one tool per duty |
| Helpers for scripts | A script that needs more than a command and its arguments calls a Node.js file under `scripts`, so it runs the same under `cmd.exe` and `/bin/sh` |

### Scripts

Every caller, a developer, CI, the hook, or an agent, runs a script with `pnpm run <name>`. `node --run` and `npm run` are not used, because only pnpm runs a script on the pinned Node.js [T1].

"Changes tracked files" means whether the script rewrites any file under version control. "Writes" lists what it writes on purpose, outside the files under version control.

| Script | Guarantee | Changes tracked files | Writes | In `check` |
|---|---|---|---|---|
| `build` | Removes `dist`, then compiles `src` with `tsconfig.build.json` into JavaScript and declarations in `dist`, as [T4] fixes. Exits non-zero on any compiler error | No | `dist` | Yes |
| `start` | Runs `dist/main.js` on the pinned Node.js and prints the sample's output. It does not build first, so it fails when `build` has not run | No | Nothing | No |
| `format` | Rewrites every file in the formatter's scope to the formatter's output | Yes | Nothing else | No |
| `format:check` | Exits non-zero when any file in the formatter's scope differs from the formatter's output, and lists it | No | Nothing | Yes |
| `typecheck` | Runs `tsc` with `tsconfig.json`, which sets `noEmit` [T2]. Exits non-zero on any type error | No | Nothing | Yes |
| `strip-types` | Strips the types of every TypeScript file under `src` with `stripTypeScriptTypes` of `node:module`, then runs `node --check` on the output as an ES module, the decorator gate of [T3]. Exits non-zero when either step rejects a file, and names the file | No | Nothing | Yes |
| `lint` | Runs the linter of [T3] with its type-aware rules. Exits non-zero on any error and on any warning. Never applies a fix | No | Nothing | Yes |
| `dead-code` | Exits non-zero on an unused file, export, or dependency. The entries of [T4] and the run entry count as used | No | Nothing | Yes |
| `workflows` | Lints the GitHub Actions workflows with the tool of the supply chain record [I5]. Exits non-zero on a workflow that breaks its rules | No | Nothing | Yes |
| `secrets` | Scans the files under version control with the tool of the supply chain record [I6]. Exits non-zero on a detected secret | No | Nothing | Yes |
| `audit-policy` | Runs `pnpm audit --json --audit-level info`, or reads the recorded file it is given, and applies the blocking severity and the exceptions of the supply chain record. Exits non-zero on a blocking advisory, an invalid exception, or audit data it cannot read | No | Nothing | No. It reads the live registry, so a scheduled workflow runs it, and the harness proves its policy on recorded data |
| `test` | Runs every test once, never in watch mode. Exits non-zero when any test fails | No | Nothing | No, while `coverage` exists. Until then, yes |
| `coverage` | Runs the same tests as `test` with coverage over every source file. Exits non-zero when a test fails or a threshold of the test record is missed | No | `coverage` | Yes, in place of `test` |
| `test:types` | Runs the type-level tests with the official compiler as the judge. Exits non-zero when a type expectation fails | No | Nothing | Yes |
| `pack:check` | Packs the tarball, compares its file list with the list [T4] allows, then installs it into a temporary project outside the repository on the consumer minimum and imports it and resolves its types there. Exits non-zero on any difference or failure | No | A temporary directory outside the repository, removed afterwards | Yes, after `build` [I7] |
| `pr-title` | Reads one PR title from standard input. Exits non-zero unless it follows Conventional Commits | No | Nothing | No. It needs a title, which only the PR workflow supplies |
| `check` | Runs every gate marked yes, in the order below, each through `pnpm run`, joined by `&&`. Exits non-zero when any gate fails, and runs no later gate. Never runs a script that changes tracked files | No | `dist`, `coverage` | Not applicable |

The order of `check`, cheapest and most local first, with the build last so that a later contract check finds a fresh `dist`:

```mermaid
flowchart LR
  A[format:check] --> B[typecheck] --> C[strip-types] --> D[lint] --> E[dead-code] --> F[workflows] --> G[secrets] --> H[coverage] --> I[test:types] --> J[build] --> K[pack:check]
```

`pack:check` runs after `build`. A gate joins `check` in the Issue that adds it, at its place in this order. Until then the name is reserved and `check` does not list it. `test` takes the place of `coverage` until the coverage Issue adds `coverage`.

Rules every script follows:

- No script is named `install`, `prepare`, or `pre` or `post` followed by the name of another script, because pnpm would run it without being asked [S2].
- No script uses shell syntax other than `&&` and quoted arguments, because scripts run under `cmd.exe` on Windows [S2]. Anything more goes into a file under `scripts`.
- No gate in `check` changes a tracked file. A gate that has a fixing mode keeps it in a separate script, as `format` does.
- A gate reads its configuration from the tool's file at the root, so that the gate run alone and the gate run inside `check` behave the same.
- The pre-commit hook runs the same tool with the same configuration as the gate, limited to the staged files, and is not a script.

Commands that stay outside the script set:

| Command | Why it is not a script |
|---|---|
| `pnpm exec lefthook install` | It writes into Git's hooks [S9], and the pre-commit Issue forbids a script that does [I4] |
| `pnpm install --frozen-lockfile` | It is the install step that [T1] fixes, and it runs before any script can |

Why this one:

- One package at the root is the layout that [T4] was written for and that the Epic allows [I1].
- A separate run entry keeps the public entry free of side effects and keeps the command readable. Its cost, `dist/main.js` in the tarball with no export that reaches it, stays inside the contract of [T4].
- An `&&` chain is the only aggregate whose order and behavior no tool version can move, and it runs unchanged under both shells. Reporting every failure in one run is the one thing it gives up.
- The names follow the spike of [T3], so the gates that the toolchain record already proved keep their names. A suffix marks the only two pairs that share a tool: `format` and `format:check`, and `test` and `test:types`.

Consequences:

- The sample Issue writes `build` and `start`, adds `src/main.ts`, and ignores `dist` and `coverage` in Git.
- The CI Issue adds `check` with the gates that exist by then, and the workflow runs `pnpm run check` [I3].
- Each gate's Issue writes its script under the name and guarantee above, adds it to `check` at its place, and passes the flag that keeps its guarantee, such as `--check` for the formatter, `run` for the test runner, and `--deny-warnings` for the linter [S6] [S7] [S8].
- The dead-code Issue must count `src/main.ts` as an entry, or the gate reports it as an unused file.
- The package contract Issue must allow `dist/main.js` and its declaration in the tarball's file list, because `files` ships all of `dist` [T4].
- An agent that sees `check` fail fixes the first failing gate and runs `check` again. It does not see later failures in the same run.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| One package at the root | An accepted Issue needs a second package in this repository | A workspace, with a new record that moves the paths of [T4] |
| Separate run entry | The package contract Issue cannot allow `dist/main.js` in the tarball, or the sample no longer needs a command that prints | Remove `start` and `src/main.ts`, or exclude `src/main.ts` from `tsconfig.build.json` and run it through type stripping |
| `&&` chain in `check` | A full `check` on CI takes over ten minutes, so stopping at the first failure costs more than one run per failure | The regex selector with `--sequential` and `--no-bail` [S3], with every gate renamed under one prefix in the order above, checked on the pinned pnpm |
| `check` stops before later gates | Agents or reviewers report that fixing one failure at a time is the main cost of the loop | The same regex selector, or a Node.js runner under `scripts` |
| Script names | A tool chosen by a later record has a duty that no name above covers | A new name added to this record, in the same pattern |
| Scripts run through `pnpm run` only | pnpm stops running scripts on the pinned Node.js, or [T1] moves to another package manager | The run command of the package manager that [T1] chooses |
| No shell syntax beyond `&&` | A script cannot be written as a command, its arguments, and `&&`, and a file under `scripts` costs more than the emulator | `shellEmulator` set to true in `pnpm-workspace.yaml` [S2], with a smoke run on Windows |

## Sources

All sources were accessed on 2026-12-11.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| T1 | docs/decisions/t1-runtime.md in this repository | not applicable | The package manager, the pinned Node.js, and the frozen install |
| T2 | docs/decisions/t1-typescript.md in this repository | not applicable | `tsconfig.json` with `noEmit`, and the compiler as the type checker |
| T3 | docs/decisions/t1-toolchain.md in this repository | not applicable | One tool per duty, the script names of its spike, the decorator gate, and `allowBuilds` |
| T4 | docs/decisions/t1-package.md in this repository | not applicable | The library entry, `exports`, `files`, the build command, and the tarball contract |
| S1 | https://pnpm.io/settings | 2026-12-11 | `pnpm-workspace.yaml` as the settings file, and a missing `packages` field including only the root package |
| S2 | https://pnpm.io/settings/other | 2026-12-11 | `enablePrePostScripts` defaulting to true, `scriptShell` using `cmd.exe` on Windows and `/bin/sh` elsewhere, the shell emulator, and `node --run` ignoring it |
| S3 | https://pnpm.io/cli/run | 2026-12-11 | Regex selection, its lexicographic order, concurrency since pnpm 12.2.0, `--sequential`, and `--no-bail` |
| S4 | https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html | 2026-12-11 | An `&&` list in the POSIX shell and its exit status |
| S5 | https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmd | 2026-12-11 | `&&` in `cmd.exe` running the next command only after a success |
| S6 | https://vitest.dev/guide/cli | 2026-12-11 | `vitest` entering watch mode in an interactive terminal, and `vitest run` as a single run |
| S7 | https://oxc.rs/docs/guide/usage/formatter/cli.html | 2026-12-11 | Oxfmt writing in place by default, and `--check` |
| S8 | https://oxc.rs/docs/guide/usage/linter/cli.html | 2026-12-11 | Oxlint's `--fix` and `--deny-warnings` |
| S9 | https://lefthook.dev/usage/commands/install/ | 2026-12-11 | `lefthook install` installing the configured hooks into Git's hooks |
| I1 | https://github.com/maro114510/typescript-template/issues/1 | 2026-12-11 | The Epic leaving monorepo support out of scope |
| I2 | https://github.com/maro114510/typescript-template/issues/14 | 2026-12-11 | The sample Issue running the build script, then the start script |
| I3 | https://github.com/maro114510/typescript-template/issues/15 | 2026-12-11 | The CI Issue running `check` on every pull request and push to main |
| I4 | https://github.com/maro114510/typescript-template/issues/29 | 2026-12-11 | The pre-commit Issue forbidding a script that sets `core.hooksPath` or writes into `.git/hooks` |
| I5 | https://github.com/maro114510/typescript-template/issues/31 | 2026-12-11 | The workflow security gate taking its tool from the supply chain record |
| I6 | https://github.com/maro114510/typescript-template/issues/32 | 2026-12-11 | The secret scanning gate taking its tool from the supply chain record |
| I7 | https://github.com/maro114510/typescript-template/issues/37 | 2026-12-11 | The package contract check running in `check` or as a named CI job |

Versions named in this record, each checked with `npm view <package>@<version> version` on 2026-12-11: `pnpm@12.2.0`.
