# T4: Static analysis rules

Status: decided on 2026-12-15.

The tool for each static duty is already chosen: Oxfmt for format, the official compiler for the type check, Oxlint with oxlint-tsgolint for lint, and Knip for dead code [R1]. This record does not choose them again. It decides what each gate enforces: the lint rules and the purpose of each, the strictness options of the type check, the format scope, and how dead code detection treats the public entry points. The Issues of the four gates follow it: format [I1], type check [I2], lint [I3], and dead code [I4].

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Five records of this repository are cited by tag: the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [R1], the compiler and its settings from [docs/decisions/t1-typescript.md](t1-typescript.md) as [R2], the layout and script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [R3], the test rules from [docs/decisions/t3-testing.md](t3-testing.md) as [R4], and the artifact contract from [docs/decisions/t1-package.md](t1-package.md) as [R5].

No spike script is committed, as the Issue allows. The claims that no document settles were measured on 2026-12-15 in temporary directories outside the repository, on a copy of the repository tree with the tools at the versions [R1] pins: oxfmt 0.81.0, oxlint 1.96.0, oxlint-tsgolint 7.0.2009, knip 6.52.0, and typescript 7.0.2, on macOS arm64 with Node.js 26.13.0. The Checks section lists what ran and what it returned.

## Candidates

### Lint rule set

| Candidate | What it is |
|---|---|
| The default category | The `correctness` category that Oxlint turns on by itself [S2]. With the default plugins it enables 111 rules |
| Wider categories | `correctness`, `suspicious`, and `pedantic` at error, with the `typescript`, `unicorn`, `oxc`, and `vitest` plugins. It enables 282 rules |
| The default rules by name | Every category off, and each default rule that the compiler does not already reject named in `rules`, with the 11 rules of the Issue that are not default added. It enables 102 rules, the 91 default rules and those 11 |
| The rules the Issue names | Every category off, and only the rules for unhandled and misused Promises, unsafe `any`, needless assertions, and exhaustiveness named in `rules`, plus the two that [R1] and [R4] already require [S1] |

### Format scope

| Candidate | What it is |
|---|---|
| Every supported file | Everything Oxfmt supports and Git tracks, Markdown included |
| Everything but Markdown and fixtures | The same, with `**/*.md` and `fixtures/**` ignored |
| `src` only | Only the TypeScript sources |

### Dead code detection

| Candidate | What it is |
|---|---|
| Knip defaults | No configuration file. Knip finds `src/index.ts` and `src/main.ts` by its default patterns and scans every JavaScript and TypeScript file [S6] |
| Named entries and project | `entry` and `project` set in `knip.json`, which replace the defaults [S6] |
| Entry exports reported | `includeEntryExports` on, so that an export of an entry file with no user is reported [S7] |
| Entry exports left alone | The default, so that the exports of an entry file count as used |
| Every issue type | Knip reports every type it knows, among them unresolved imports [S8] |
| Without unresolved imports | `exclude` set to `["unresolved"]` [S9] |

## Comparison

The criteria come from the Issue and from [R1]: each rule has a purpose, more rules are not better, no defect has two reporters, the compiler stays the only type reporter, the fixtures of the harness stay out of the normal gates, and the public entry points are never reported.

### Lint rule set

| Criterion | Default category | Wider categories | Default rules by name | Rules the Issue names |
|---|---|---|---|---|
| Rules that need a purpose in the table | 111 | 282 | 102 | 14 |
| An Oxlint upgrade can enable a rule that no record reviewed | Yes. Oxlint documents type-aware linting as outside its semantic versioning [R1] | Yes | No | No |
| No defect has a second reporter | No. 20 of the 111 rules report a defect that the compiler already rejects | No | Yes, once those 20 are left off | Yes, once the condition check of one rule is off |
| Covers the four topics of the Issue | Partly. `no-floating-promises` and `await-thenable` are in, and `no-misused-promises`, the `no-unsafe-*` rules, `no-unnecessary-type-assertion`, and `switch-exhaustiveness-check` are not | Yes | Yes | Yes |

Findings that drive the decision:

- The Issue says that more rules are not better, and each rule needs a purpose. The default category holds 111 rules that no record reviewed, and the compiler already rejects the defect of 20 of them: `eslint/constructor-super`, `getter-return`, `no-class-assign`, `no-const-assign`, `no-delete-var`, `no-dupe-class-members`, `no-dupe-keys`, `no-func-assign`, `no-import-assign`, `no-new-native-nonconstructor`, `no-obj-calls`, `no-setter-return`, `no-this-before-super`, `no-unsafe-negation`, `no-with`, `use-isnan`, `valid-typeof`, and `typescript/no-duplicate-enum-values`, `no-unnecessary-parameter-property-assignment`, `prefer-namespace-keyword`. Keeping the default would make the compiler and Oxlint two reporters of those defects.
- Naming the other 91 default rules and adding the 11 rules of the Issue that are not default would give a table of 102 rows, most of them for defects that the Issue does not name. The 14 rules of the Issue are the smaller table that meets it, and a rule that proves its worth joins by name.
- The compiler rejects a Promise used as a condition as TS2801, and `typescript/no-misused-promises` reports the same code through its option `checksConditionals`. The rule also reports a Promise given to a callback that expects no value, which the compiler accepts. Turning `checksConditionals` off leaves each defect with one reporter.
- `typescript/no-unnecessary-type-assertion` reports a repeated non-null assertion, so `typescript/no-extra-non-null-assertion` would report the same code twice and is left out.
- `typescript/no-non-null-assertion` is not enabled. With `noUncheckedIndexedAccess` on [R2], a non-null assertion is the usual way to say that an index is in range, and the Issue asks only for needless assertions.
- `vitest/no-disabled-tests` reports `.skip`, a skipped suite, and a test without a body, and it does not report `.todo`, `skipIf`, `runIf`, or a skip called inside a test. That closes the question that [R4] left open, and the review rule of [R4] for those forms stays.

### Format scope

| Criterion | Every supported file | Everything but Markdown and fixtures | `src` only |
|---|---|---|---|
| A fixture with a deliberate format error can exist | No. The format gate would reject it | Yes | Yes |
| Rewrites the six decision records | Yes. It pads every table cell to the widest cell of its column, 160 to 382 changed lines per record | No | No |
| A one-cell edit of a table in a record changes only that line | No. A wider cell moves every line of the table | Yes | Yes |
| Covers the files that carry the build and the supply chain | Yes | Yes | No. `package.json` and the workflows stay unchecked |

### Dead code detection

| Criterion | Knip defaults | Named entries and project |
|---|---|---|
| Fixture directories stay out of the scan | No. The default project holds every file, and the two fixture files are reported as unused files | Yes. `project` is `src/**/*.ts` |
| The entries of [R5] and the run entry are named in the repository | No. They rely on the default patterns [S6] | Yes |

| Criterion | Entry exports reported | Entry exports left alone |
|---|---|---|
| The public API is never reported | No. An export of `src/index.ts` that no file imports is reported | Yes, the measured default |
| An export of a non-entry file with no user is reported | Yes | Yes |

| Criterion | Every issue type | Without unresolved imports |
|---|---|---|
| An import that does not resolve has one reporter | No. `tsc` reports it as TS2307 and Knip reports it too | Yes. `tsc` reports it |

## Decision

### Lint

`.oxlintrc.json`:

```json
{
  "options": { "typeAware": true },
  "plugins": ["typescript", "vitest"],
  "categories": { "correctness": "off" },
  "ignorePatterns": ["fixtures/**"],
  "rules": {
    "typescript/no-floating-promises": "error",
    "typescript/no-misused-promises": ["error", { "checksConditionals": false }],
    "typescript/await-thenable": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-return": "error",
    "typescript/use-unknown-in-catch-callback-variable": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/switch-exhaustiveness-check": "error",
    "eslint/no-unused-vars": "error",
    "vitest/no-disabled-tests": "error"
  }
}
```

Rules for the configuration:

- `categories.correctness` is `off` and no other category is on, so a rule is enabled only by a line in `rules` [S1].
- `plugins` names the plugins of the rules. The field overwrites the base set of plugins [S1].
- Every rule is at `error`, and the script passes `--deny-warnings` as [R3] requires, so a rule added at `warn` fails the gate too [S2].
- `options.typeAware` is true and `options.typeCheck` is unset. `tsrs` is not installed, so the backend stays oxlint-tsgolint, and `tsc` stays the only type reporter [R1] [S4].
- `ignorePatterns` holds `fixtures/**`, so the fixtures of the harness never reach the normal gate [I5]. Files that `.gitignore` names, such as `dist` and `coverage`, are skipped by default [S3].
- `eslint/no-unused-vars` keeps its defaults, so the gaps that [R1] states for it stay.

The enabled rules are the rows of this table, and the lint Issue checks that the rules which `oxlint --rules` marks as enabled are these rules and no others [I3]. The first three groups are the topics of the Issue, and the last holds the two rules that earlier records require.

| Rule | Topic | Needs types | Purpose |
|---|---|---|---|
| `typescript/no-floating-promises` | Unhandled and misused Promises | yes | A Promise created without code to handle its resolution or rejection loses its rejection. The compiler accepts it [S10] |
| `typescript/no-misused-promises` | Unhandled and misused Promises | yes | A Promise given where it is not handled, such as a callback that expects no value, loses its rejection. The condition check is off, because the compiler already rejects a Promise in a condition [S10] |
| `typescript/await-thenable` | Unhandled and misused Promises | yes | Awaiting a value that is not a Promise is often a forgotten call [S10] |
| `typescript/no-explicit-any` | Unsafe `any` | no | Writing `any` disables type checking for that value [S10] |
| `typescript/no-unsafe-argument` | Unsafe `any` | yes | An `any` value passed as an argument is checked against nothing [S10] |
| `typescript/no-unsafe-assignment` | Unsafe `any` | yes | An `any` value assigned to a typed target carries no guarantee of that type [S10] |
| `typescript/no-unsafe-call` | Unsafe `any` | yes | Calling an `any` value cannot be checked for its parameters or its result [S10] |
| `typescript/no-unsafe-member-access` | Unsafe `any` | yes | A member read off an `any` value cannot be checked to exist [S10] |
| `typescript/no-unsafe-return` | Unsafe `any` | yes | An `any` value returned from a typed function passes the unchecked type to the caller [S10] |
| `typescript/use-unknown-in-catch-callback-variable` | Unsafe `any` | yes | The callback of a `catch` call on a Promise receives an `any` error, which `useUnknownInCatchVariables` narrows only for a `try` and `catch` statement [S10] |
| `typescript/no-unnecessary-type-assertion` | Needless assertions | yes | An assertion that does not change the type is noise, a repeated non-null assertion among them [S10] |
| `typescript/switch-exhaustiveness-check` | Exhaustiveness | yes | A switch on a union must name every member, and a `default` branch does not count, so a new member fails the gate and does not fall into the default [S10] |
| `eslint/no-unused-vars` | Required by [R1] | no | An unused local or parameter is a leftover of a change, and this rule is the only reporter of unused names, because `noUnusedLocals` and `noUnusedParameters` are off [R1] [S10] |
| `vitest/no-disabled-tests` | Required by [R4] | no | A skipped test or a test without a body passes while it checks nothing [R4] [S10] |

The default rules that the table leaves out stay off. A rule joins the table through an edit of this record that gives its purpose, and `.oxlintrc.json` changes with it.

### Type check

| Item | Decision |
|---|---|
| Settings | Exactly those of [R2]. `tsconfig.json` at the root already holds them, and `tsc --showConfig -p tsconfig.json` prints every option of the strictness table of [R2] with its chosen value |
| Command | `tsc -p tsconfig.json`, which sets `noEmit` [R3] |
| Unused locals and parameters | `noUnusedLocals` and `noUnusedParameters` stay off, so Oxlint reports them, as [R2] decides |

### Format

`.oxfmtrc.json`:

```json
{ "ignorePatterns": ["**/*.md", "fixtures/**"] }
```

| Item | Decision |
|---|---|
| Formatted | Every file that Oxfmt supports and Git tracks, minus the exclusions. Today that is the files with the extensions `.ts`, `.js`, `.json`, and `.yml` |
| Excluded | `**/*.md`, so that a table cell never moves its neighbors, and `fixtures/**`, so that a format fixture can be misformatted on purpose |
| Excluded by default | `.gitignore` entries such as `dist`, `coverage`, and `node_modules`, and the lockfile [S5] |
| Options | None. The defaults of Oxfmt hold |
| Commands | `oxfmt` writes, and `oxfmt --check` never writes, as [R3] fixes |

### Dead code

`knip.json`:

```json
{
  "entry": ["src/index.ts", "src/main.ts"],
  "project": ["src/**/*.ts"],
  "exclude": ["unresolved"],
  "ignoreDependencies": ["lefthook"]
}
```

| Item | Decision |
|---|---|
| Entry points | `src/index.ts`, the library entry of [R5], and `src/main.ts`, the run entry of [R3]. Knip adds the test files by its Vitest plugin [S6] |
| Public exports | An export of an entry file is never reported, which is the default, and `includeEntryExports` stays off [S7]. Every other export must have a user, which can be a test |
| Scope | `project` is `src/**/*.ts`, so the fixtures are never scanned. The configuration has no `ignore` entry. Its one other exception, `ignoreDependencies` for `lefthook`, is the next row |
| Hook dependency | `lefthook` is never imported or run by a script, because the pre-commit hook is opt-in and one explicit command installs it [R3]. Knip's Lefthook plugin counts the package as used only when `CI` is set or when an installed hook file runs it, so without the exception `check` fails for a developer who has not opted in. On CI Knip prints a configuration hint that the entry is unneeded, and exits 0 |
| Issue types | Every type Knip reports by default, except `unresolved`. The compiler is the only reporter of an import that does not resolve [S8] [S9] |

### Reporters of each defect

| Defect | The only reporter | What stays quiet about it |
|---|---|---|
| Layout | Oxfmt | Oxlint enables no style or layout rule |
| Type error | `tsc` | Oxlint `typeCheck` is unset, and Knip excludes `unresolved` |
| A Promise in a condition | `tsc` | `no-misused-promises` has `checksConditionals` off |
| Unused local or parameter | Oxlint `eslint/no-unused-vars` | `noUnusedLocals` and `noUnusedParameters` are off |
| Unused file, export, or dependency | Knip | Oxlint has no rule for the exports of a file |
| A skipped test | Oxlint `vitest/no-disabled-tests` | The runner has no option for it [R4] |
| A focused test, an assertion-free test | The Vitest runner [R4] | `vitest/no-focused-tests` and `vitest/expect-expect` stay off |

Why this one:

- The 14 rules are the smallest table that meets the Issue, each row has a purpose, and no defect has a second reporter.
- Markdown tables are the main content of the records, and padding them to the widest cell turns a one-cell edit into a rewrite of the table.
- Naming the entries and the project in `knip.json` records the contract of [R5] and [R3], and a fixture directory never enters the scan.

Consequences:

- The lint Issue writes `.oxlintrc.json` as above [I3]. A file named on the command line under `ignorePatterns` is not checked: Oxfmt exits 2, and Oxlint prints `No files found to lint` and exits 1. A harness case therefore points the tool at a configuration without the pattern, and checks the rule name in the output [I5].
- The format Issue adds `.oxfmtrc.json` and the scripts `format` and `format:check`, and reformats the files that no longer match [I1].
- The dead code Issue writes `knip.json`, and its harness cases run Knip on a fixture directory with `--directory` [I4].
- An upgrade of `oxlint` or `oxlint-tsgolint` can change the results of the type-aware rules [R1]. It goes through a reviewed change.

## Checks

Each check ran on 2026-12-15 on a copy of the repository tree, and none of the fixtures is committed.

| What | Result |
|---|---|
| The rules exist | `oxlint --rules -f json` names all 14. 12 belong to the `typescript` plugin, one to `vitest`, and one is a core rule. 11 need type information |
| The configuration enables exactly the table | `oxlint --rules` marks 14 rules as enabled, and they are the rows of the table |
| The configuration passes on the current tree | `oxlint --deny-warnings` exits 0 on 7 files with 14 rules |
| One fixture per rule | Each of the 14 rules exits 1 on its own fixture and names its rule. `switch-exhaustiveness-check` does so with and without a `default` branch |
| The compiler on the same fixtures | `tsc -p tsconfig.json` exits 0 on all of them, except the fixture of a Promise in a condition |
| `no-misused-promises` against the compiler | A Promise in a condition fails `tsc` with TS2801, and Oxlint exits 0 on it with `checksConditionals` off and 1 with it on. An async callback passed to `forEach` exits 1 under Oxlint and 0 under `tsc` |
| `no-unnecessary-type-assertion` on `a!!` | It reports the second assertion, so `no-extra-non-null-assertion` is left out |
| `eslint/no-unused-vars` with its defaults | It reports an unused local, and skips an unused parameter that comes before a used one and a parameter named with a leading underscore, as [R1] states |
| `vitest/no-disabled-tests` on other forms | It reports `.skip`, `describe.skip`, and a test with no body. It reports none of `.todo`, `skipIf`, `runIf`, and `ctx.skip()` |
| Rule counts of the candidates | The default plugins with the default category enable 111 rules. With the four plugins, the three categories `correctness`, `suspicious`, and `pedantic` enable 282, and a set of 102 rules built as the default rules by name, close to the candidate, passes on the current tree |
| The default rules that the compiler rejects | Each of the 20 named in the comparison fails `tsc -p tsconfig.json` on its fixture |
| `tsconfig.json` against [R2] | The file equals the settings block of [R2] key by key, and `tsconfig.build.json` adds `noEmit`, `declaration`, `rootDir`, and `outDir` |
| `oxfmt --check` with defaults on the tree | It reports the six decision records, whose tables it pads, and `package.json` |
| `oxfmt --check` with the `ignorePatterns` of this record | It reports `package.json` alone, and after one `oxfmt` run it exits 0 |
| A named file under `ignorePatterns` | `oxfmt --check` exits 2 with `Expected at least one target file`, and `oxlint` prints `No files found to lint` and exits 1. With `-c` pointing to a configuration without the pattern, each rejects the fixture |
| `knip` with no configuration | It reports the two fixture files as unused files |
| `knip` with the configuration above | Exits 0 on the current tree, reports an unused file and an unused export of a non-entry file, and reports no export of `src/index.ts` or `src/main.ts`. An export that only a test imports is not reported |
| `knip` with `unresolved` not excluded | It reports `./nope.ts` as an unresolved import beside the TS2307 of `tsc` |
| `knip --directory` on a fixture directory | It reports the unused export of the fixture and exits 1 |

Not verified:

- Windows and Linux, because the checks ran on macOS only.
- The pinned pnpm 12.26.0 beyond the install of the check copy, and any GitHub Actions run.
- The rules on code that the template does not hold yet. The sample holds five files, and `no-unsafe-assignment` and its neighbors may produce noise on a codebase that parses untyped data.
- Run time. The sample is too small for a timing to mean anything.
- Oxlint with `tsrs` installed. Installing it switches the backend [S4], and this record does not install it.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| 14 rules, with the default rules off | An Issue reports a defect that no gate caught and a default rule would have | That rule added to the table by name, with its purpose |
| `checksConditionals` off | The compiler stops rejecting a Promise in a condition | The option on |
| `no-non-null-assertion` not enabled | An Issue reports an unsound non-null assertion that no enabled rule caught | The rule in the table, with a purpose |
| `vitest/no-disabled-tests` and review for the other skip forms | A lint rule or a runner option reports `.todo`, `skipIf`, `runIf`, or a skip inside a test | That rule or option, with the review row of [R4] removed |
| Markdown not formatted | Oxfmt gains an option that keeps a table cell edit local, or the records stop using wide tables | `**/*.md` removed from `ignorePatterns`, followed by a one-time reformat |
| `fixtures/**` ignored by the format and lint configuration | The harness cannot reach a fixture through `-c` in a tool | The fixture directory left out by the script's path arguments instead of by the configuration |
| Knip with named entries and project | A second entry point or a second package joins the template | The entry added to `entry`, or Knip workspaces by a new record |
| `lefthook` ignored by Knip | Knip's Lefthook plugin counts the package as used without `CI` set and without an installed hook, or the hook becomes a gate in `check` | `ignoreDependencies` removed from `knip.json` |
| `unresolved` excluded from Knip | `tsc` stops reporting unresolved imports, or Knip reports one that `tsc` accepts | `unresolved` removed from `exclude` |
| Entry exports left alone | A second public entry point has an export that nothing should keep | `includeEntryExports` on, with the public exports tagged for Knip [S7] |

## Sources

All sources were accessed on 2026-12-15.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| R1 | docs/decisions/t1-toolchain.md in this repository | not applicable | The tool per duty, the pinned versions, one reporter per defect, and `eslint/no-unused-vars` at error |
| R2 | docs/decisions/t1-typescript.md in this repository | not applicable | The strictness options, and `noUnusedLocals` and `noUnusedParameters` off |
| R3 | docs/decisions/t2-layout.md in this repository | not applicable | Script names and guarantees, and the run entry |
| R4 | docs/decisions/t3-testing.md in this repository | not applicable | The test rules, `vitest/no-disabled-tests`, and the rules that the runner reports |
| R5 | docs/decisions/t1-package.md in this repository | not applicable | The library entry |
| S1 | https://oxc.rs/docs/guide/usage/linter/config-file-reference.html | 2026-12-15 | `categories`, `plugins` overwriting the base set, `ignorePatterns`, `options.typeAware`, and individual rules overriding a category |
| S2 | https://oxc.rs/docs/guide/usage/linter/cli.html | 2026-12-15 | The categories, `correctness` as the default, and `--deny-warnings` |
| S3 | https://oxc.rs/docs/guide/usage/linter/ignore-files.html | 2026-12-15 | Files matched by `.gitignore` skipped, and `ignorePatterns` |
| S4 | https://oxc.rs/docs/guide/usage/linter/type-aware.html | 2026-12-15 | Type-aware linting through `options.typeAware`, the need for `oxlint-tsgolint`, and `tsrs` taking over when installed |
| S5 | https://oxc.rs/docs/guide/usage/formatter/ignore-files.html | 2026-12-15 | `ignorePatterns`, a matching file not formatted even when named, `.gitignore` and `node_modules` ignored, and lock files always ignored |
| S6 | https://knip.dev/explanations/entry-files | 2026-12-15 | The default entry and project patterns, custom values replacing them, plugins adding entries, and `.gitignore` respected |
| S7 | https://knip.dev/reference/configuration | 2026-12-15 | `entry`, `project`, `exclude` as a root option, and `includeEntryExports` |
| S8 | https://knip.dev/reference/issue-types | 2026-12-15 | Unresolved imports as an issue type |
| S9 | https://knip.dev/features/rules-and-filters | 2026-12-15 | `exclude` in the configuration file |
| S10 | https://oxc.rs/docs/guide/usage/linter/rules.html, and for each rule of the table the page https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-floating-promises.html and its siblings, with `eslint/no-unused-vars` and `vitest/no-disabled-tests` under their own plugin | 2026-12-15 | The rule index, and what each rule of the table reports, including the option `checksConditionals` of `no-misused-promises` |
| I1 | https://github.com/maro114510/typescript-template/issues/25 | 2026-12-15 | The format gate Issue, which takes its file types and exclusions from this record |
| I2 | https://github.com/maro114510/typescript-template/issues/26 | 2026-12-15 | The type check gate Issue, which takes its strictness options from [R2] |
| I3 | https://github.com/maro114510/typescript-template/issues/27 | 2026-12-15 | The lint gate Issue, which enables the rules of this record and fails on any warning |
| I4 | https://github.com/maro114510/typescript-template/issues/28 | 2026-12-15 | The dead code gate Issue, which takes its configuration from this record |
| I5 | https://github.com/maro114510/typescript-template/issues/22 | 2026-12-15 | The harness Issue, which keeps the fixtures out of every normal gate |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-15: `oxfmt@0.81.0`, `oxlint@1.96.0`, `oxlint-tsgolint@7.0.2009`, `knip@6.52.0`, `typescript@7.0.2`.
