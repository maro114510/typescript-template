# T4: Static analysis rules

Status: decided on 2026-12-15.

The tool for each static duty is already chosen: Oxfmt for format, the official compiler for the type check, Oxlint with oxlint-tsgolint for lint, and Knip for dead code [T1]. This record does not choose them again. It decides what each gate enforces: the lint rules and the purpose of each, the type check scope and its strictness options, the format scope, and how dead code detection treats the public entry points. The Issues of the four gates follow it: format [I1], type check [I2], lint [I3], and dead code [I4]. The harness that proves each gate rejects a fixture [I5] already exists.

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Five records of this repository are cited by tag: the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [T1], the compiler and its settings from [docs/decisions/t1-typescript.md](t1-typescript.md) as [T2], the layout and script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [T3], the test rules from [docs/decisions/t3-testing.md](t3-testing.md) as [T4], and the artifact contract from [docs/decisions/t1-package.md](t1-package.md) as [T5].

No spike script is committed, as the Issue allows. The claims that no document settles were measured on 2026-12-15 in temporary directories outside the repository, on a copy of the repository tree with the tools at the versions [T1] pins: oxfmt 0.81.0, oxlint 1.96.0, oxlint-tsgolint 7.0.2009, knip 6.52.0, and typescript 7.0.2, on macOS arm64 with Node.js 26.13.0. The Checks section lists what ran and what it returned.

## Candidates

### Lint rule set

| Candidate | What it is |
|---|---|
| The default category | The `correctness` category that Oxlint turns on by itself [S2]. With the default plugins it enables 111 rules |
| Wider categories | `correctness`, `suspicious`, and `pedantic` at error, with the `typescript`, `unicorn`, `oxc`, and `vitest` plugins. It enables 282 rules, against 128 for `correctness` alone with the same plugins |
| An allowlist | Every category off, and each enabled rule named in `rules` at error [S1] |
| Only the rules the Issue names | An allowlist of the rules for unhandled and misused Promises, unsafe `any`, needless assertions, and exhaustiveness, plus the two that [T1] and [T4] already require |

### Format scope

| Candidate | What it is |
|---|---|
| Every supported file | Everything Oxfmt supports and Git tracks, Markdown included |
| Everything but Markdown and fixtures | The same, with `**/*.md` and `fixtures/**` ignored |
| `src` only | Only the TypeScript sources |

### Type check scope

| Candidate | What it is |
|---|---|
| `src` only | `include` stays `["src"]`, which holds the tests and no configuration file |
| `src` and root TypeScript configuration files | `include` becomes `["src", "*.config.ts"]` |
| A second tsconfig for configuration files | A separate file and a separate script for the root configuration files |

### Unreachable code and unused labels

| Candidate | What it is |
|---|---|
| Left unset | `allowUnreachableCode` and `allowUnusedLabels` keep their default, which gives an editor hint and no error [S10] |
| Set to false | The compiler reports both as errors [S10] |

### Dead code detection

| Candidate | What it is |
|---|---|
| Knip defaults | No configuration file. Knip finds the entries `src/index.ts` and `src/main.ts` by its default patterns, and scans every JavaScript and TypeScript file [S6] |
| Named entries and project | `entry` and `project` set in `knip.json`, which replace the defaults [S6] |
| Entry exports reported | `includeEntryExports` on, so that an export of an entry file with no user is reported [S7] |
| Entry exports left alone | The default, so that the exports of an entry file count as used |
| Every issue type | Knip reports every type it knows, among them unresolved imports [S8] |
| Without unresolved imports | `exclude` set to `["unresolved"]` [S9] |

## Comparison

The criteria come from the Issue and from [T1]: each rule has a purpose, no defect has two reporters, the compiler stays the only type reporter, the gate fixtures stay out of the normal gates, and the public entry points are never reported.

### Lint rule set

| Criterion | Default category | Wider categories | Allowlist | Only the Issue's rules |
|---|---|---|---|---|
| Every enabled rule has a purpose in a table | No. 111 rules, and the set grows with an Oxlint release | No. 282 rules | Yes. The table is the set | Yes |
| An Oxlint upgrade can enable a rule that no record reviewed | Yes. Oxlint documents type-aware linting as outside its semantic versioning [T1] | Yes | No. A new rule joins only through an edit of this record | No |
| No defect has a second reporter | No. 20 of the 111 rules report a defect that the compiler already rejects, as the table of left-off rules shows | No | Yes, once those 20 are left off | Yes |
| Covers the four topics of the Issue | Partly. `no-floating-promises` is in, and `no-misused-promises`, the `no-unsafe-*` rules, `no-unnecessary-type-assertion`, and `switch-exhaustiveness-check` are not | Yes, with 180 more rules than the allowlist | Yes | Yes |
| Keeps the correctness rules that no other gate duplicates | Yes | Yes | Yes. 90 of the 111 default rules stay | No. It drops rules such as `no-self-assign` and `no-constant-condition` |

Findings that drive the decision:

- The default category holds rules that the compiler already rejects under the settings of [T2]. The checks show 17 core rules and 3 TypeScript rules whose fixture the compiler rejects, so each of them would be a second reporter of the same defect.
- A rule that the compiler rejects only in some forms stays, because it reports what the compiler accepts. The checks show four such rules, each with one fixture that the compiler rejects and one that it accepts.
- The compiler reports unreachable code and unused labels only as editor hints under its defaults [S10]. Setting `allowUnreachableCode` or `allowUnusedLabels` to false would make the compiler a second reporter of what `eslint/no-unreachable` and `eslint/no-unused-labels` report, so the two options stay unset.
- `unicorn/no-unnecessary-await` and `typescript/await-thenable` both report `await 1`. The type-aware rule also covers awaited variables, so the syntactic rule is left off.
- `typescript/no-non-null-assertion` is not enabled. With `noUncheckedIndexedAccess` on [T2], a non-null assertion is the usual way to say that an index is in range, and the Issue asks only for needless assertions. `typescript/no-unnecessary-type-assertion` and the two rules about repeated non-null assertions cover those.
- `typescript/no-unsafe-type-assertion` is not enabled. It reports every assertion that narrows a type, which the Issue does not ask for, and the unsafe `any` rules already cover the assertions that the Issue names.
- `vitest/no-disabled-tests` reports `.skip`, a skipped suite, and a test without a body, and it does not report `.todo`, `skipIf`, `runIf`, or a skip called inside a test. That closes the question that [T4] left open, and the review rule of [T4] for those forms stays.

### Format scope

| Criterion | Every supported file | Everything but Markdown and fixtures | `src` only |
|---|---|---|---|
| A fixture with a deliberate format error can exist | No. The format gate would reject it | Yes | Yes |
| Rewrites the six decision records | Yes. It pads every table cell to the widest cell of its column, 160 to 382 changed lines per record | No | No |
| A one-cell edit of a table in a record changes only that line | No. A wider cell moves every line of the table | Yes | Yes |
| Covers the files that carry the build and the supply chain | Yes | Yes | No. `package.json`, the workflows, and the TypeScript configuration stay unchecked |

### Type check scope

| Criterion | `src` only | `src` and root TypeScript configuration files | A second tsconfig |
|---|---|---|---|
| Checks the tests | Yes | Yes | Yes |
| Checks a configuration file written in TypeScript, as [I2] asks | No | Yes. A `*.config.ts` with a type error exits 1 | Yes |
| A pattern that matches no file today causes no failure | Not applicable | Yes. No such file exists today, and `tsc` exits 0 | Not applicable |
| Number of scripts and files | One | One | Two |
| Needs a change in the build configuration | No | Yes. `tsconfig.build.json` inherits `include`, so a root `*.config.ts` falls outside `rootDir` and fails the build with TS6059 | No |

### Dead code detection

| Criterion | Knip defaults | Named entries and project |
|---|---|---|
| Fixture directories stay out of the scan | No. The default project holds every file, and the two fixture files are reported as unused files | Yes. `project` is `src/**/*.ts` |
| The entries of [T5] and the run entry are named in the repository | No. They rely on Knip's default patterns [S6] | Yes |
| Lines of configuration | None | Three keys |

| Criterion | Entry exports reported | Entry exports left alone |
|---|---|---|
| The public API is never reported | No. An export of `src/index.ts` that no file imports is reported | Yes, the measured default |
| A helper exported from a non-entry file with no user is reported | Yes | Yes |

| Criterion | Every issue type | Without unresolved imports |
|---|---|---|
| An import that does not resolve has one reporter | No. `tsc` reports it as TS2307 and Knip reports it too | Yes. `tsc` reports it |

## Decision

### Lint

The rule set is an allowlist. `.oxlintrc.json` holds exactly this, with the rules of the table below as the keys of `rules`, each at `error`:

```json
{
  "options": { "typeAware": true },
  "plugins": ["typescript", "unicorn", "oxc", "vitest"],
  "categories": { "correctness": "off" },
  "ignorePatterns": ["fixtures/**"],
  "rules": { "typescript/no-floating-promises": "error" }
}
```

The `rules` object above shows one entry as the shape. The lint Issue writes all of them [I3].

Rules for the configuration:

- `categories.correctness` is `off`, and no other category is on, so a rule is enabled only by a line in `rules` [S1].
- `plugins` lists `typescript`, `unicorn`, `oxc`, and `vitest`. The field overwrites the base set of plugins, so it names the base set again and adds `vitest` [S1].
- Every rule is at `error`, and the script passes `--deny-warnings` as [T3] requires, so a rule added at `warn` fails the gate too [S2].
- `options.typeAware` is true and `options.typeCheck` is unset. `tsrs` is not installed, so the backend stays oxlint-tsgolint, and `tsc` stays the only type reporter [T1] [S4].
- `ignorePatterns` holds `fixtures/**`. Files that `.gitignore` names, such as `dist` and `coverage`, are skipped by default [S3].
- No `overrides`. The rules below hold in the tests as in the sources, and the current tests pass them.
- No option is set on any rule. `eslint/no-unused-vars` keeps its defaults, so the gaps that [T1] states for it stay.

The enabled rules are the rows of the table, and the lint Issue checks that the rules marked enabled by `oxlint --rules` are these rules and no others. The rows are grouped by the defect, and the first five groups are the four topics of the Issue and the test rule of [T4].

#### Unhandled and misused Promises

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/no-floating-promises` | yes | A Promise that nobody awaits or handles loses its rejection. The compiler accepts it. |
| `typescript/no-misused-promises` | yes | A Promise passed where a condition or a callback that returns nothing is expected loses its rejection or always counts as true. |
| `typescript/await-thenable` | yes | Awaiting a value that is not a Promise hides a call that was meant to be async. |
| `typescript/return-await` | yes | A Promise returned inside a try block escapes its catch, so the rule asks for await there and for none elsewhere. |
| `typescript/use-unknown-in-catch-callback-variable` | yes | The callback of a catch call on a Promise receives any, which strict mode narrows only for a try and catch statement. |
| `eslint/no-async-promise-executor` | no | An async executor drops the rejection of the Promise it builds. |
| `unicorn/no-await-in-promise-methods` | no | A combinator such as Promise.all takes Promises, and an awaited value defeats its concurrency. |
| `unicorn/no-single-promise-in-promise-methods` | no | A one-element array in a combinator adds a wrapper that changes nothing. |
| `unicorn/no-thenable` | no | An object with a then method is taken for a Promise by await and by resolve. |
| `oxc/missing-throw` | no | A new Error that is never thrown is a failure that gets ignored. |

#### Unsafe any

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/no-explicit-any` | no | Writing any switches the checker off for that value. |
| `typescript/no-unsafe-argument` | yes | An any value passed as an argument is checked against nothing. |
| `typescript/no-unsafe-assignment` | yes | An any value assigned to a typed target carries no guarantee of that type. |
| `typescript/no-unsafe-call` | yes | Calling an any value calls something of unknown shape. |
| `typescript/no-unsafe-member-access` | yes | Reading a member of an any value yields another any. |
| `typescript/no-unsafe-return` | yes | Returning an any value from a typed function breaks the signature without an error. |

#### Needless and unsound assertions

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/no-unnecessary-type-assertion` | yes | An assertion that changes no type is noise and survives a later change that makes it wrong. |
| `typescript/no-extra-non-null-assertion` | no | A repeated non-null assertion asserts the same thing twice. |
| `typescript/no-non-null-asserted-optional-chain` | no | A non-null assertion after an optional chain cancels the check that the chain exists for. |

#### Exhaustiveness

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/switch-exhaustiveness-check` | yes | A switch on a union must name every member, and a default does not count, so a new member fails here and is not swallowed. |

#### Tests

| Rule | Needs types | Purpose |
|---|---|---|
| `vitest/no-disabled-tests` | no | A skipped test or one without a body passes while it checks nothing, as the testing record requires. |

#### Type misuse that the compiler accepts

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/no-array-delete` | yes | delete on an array element leaves a hole and keeps the length. |
| `typescript/no-base-to-string` | yes | An object without its own toString prints as [object Object]. |
| `typescript/no-for-in-array` | yes | for in over an array yields string keys and inherited properties. |
| `typescript/no-implied-eval` | yes | A string passed to setTimeout or a similar call runs as code. |
| `typescript/no-meaningless-void-operator` | yes | void on a value that is already void or undefined does nothing. |
| `typescript/no-misused-spread` | yes | Spreading a string, a Promise, or a class instance gives a result that is rarely meant. |
| `typescript/no-redundant-type-constituents` | yes | A union or intersection member that absorbs or is absorbed by another, such as any in a union, makes the type say less than it seems to. |
| `typescript/no-duplicate-type-constituents` | yes | The same member twice in a union or intersection. |
| `typescript/no-unsafe-unary-minus` | yes | Unary minus on a value that is not a number or bigint yields NaN. |
| `typescript/no-useless-default-assignment` | yes | A default value for a parameter or a destructured name that can never be undefined never applies. |
| `typescript/require-array-sort-compare` | yes | sort without a comparer orders numbers as strings. |
| `typescript/restrict-template-expressions` | yes | A template that holds an object, an array, or a nullish value prints a useless text. |
| `typescript/unbound-method` | yes | A method read off its object and called later loses this. |

#### Type syntax that the compiler accepts and that misleads

| Rule | Needs types | Purpose |
|---|---|---|
| `typescript/no-misused-new` | no | An interface that declares constructor, or a class that declares a method named new, does not mean what it reads as. |
| `typescript/no-this-alias` | no | Assigning this to a variable escapes the lexical this that an arrow function keeps. |
| `typescript/no-unsafe-declaration-merging` | no | An interface and a class of one name merge, and the merged class has members that nothing initializes. |
| `typescript/no-useless-empty-export` | no | An empty export in a file that already exports something is dead text. |
| `typescript/no-wrapper-object-types` | no | String, Number, and similar types describe boxed objects, and the lowercase types are meant. |
| `typescript/prefer-as-const` | no | An assertion to a literal type states the literal twice, and as const cannot drift. |
| `typescript/triple-slash-reference` | no | A triple-slash path pulls a file in outside the import graph. |

#### Code that has no effect

| Rule | Needs types | Purpose |
|---|---|---|
| `eslint/no-unreachable` | no | Code after return, throw, break, or continue never runs. The compiler reports it only as an editor hint. |
| `eslint/no-unused-labels` | no | A label that no break or continue uses is dead text. The compiler reports it only as an editor hint. |
| `eslint/no-unused-vars` | no | An unused local or parameter is a leftover or a missed use, and it is the only reporter of unused names, as the toolchain record requires. |
| `eslint/no-unused-expressions` | no | An expression statement with no effect is a typo for a call or an assignment. |
| `eslint/no-unused-private-class-members` | no | A private member that nothing reads is dead. |
| `eslint/no-unassigned-vars` | no | A variable that is declared and never assigned is always undefined. |
| `eslint/no-empty-pattern` | no | An empty destructuring pattern binds nothing and is usually a mistyped default. |
| `eslint/no-empty-static-block` | no | An empty static block does nothing. |
| `eslint/no-useless-catch` | no | A catch that only rethrows adds nothing. |
| `eslint/no-useless-escape` | no | An escape that changes nothing hides what the author meant. |
| `eslint/no-useless-rename` | no | Renaming an import, export, or destructured name to itself does nothing. |
| `eslint/no-useless-backreference` | no | A backreference that can never match makes a regular expression wrong. |
| `eslint/no-self-assign` | no | Assigning a name to itself does nothing, and the author meant another name. |
| `eslint/no-extra-boolean-cast` | no | A boolean cast in a boolean context does nothing. |
| `unicorn/no-empty-file` | no | A file with no code is a leftover. |
| `unicorn/no-useless-fallback-in-spread` | no | A fallback empty object in a spread changes nothing. |
| `unicorn/no-useless-length-check` | no | A length check that the array method after it already covers. |
| `unicorn/no-useless-spread` | no | A spread that copies a value that is already new. |
| `oxc/erasing-op` | no | A multiplication by zero, an and with zero, or a similar operation always gives the same value. |
| `oxc/only-used-in-recursion` | no | A parameter that only passes itself to the recursive call has no use. |

#### Conditions and comparisons that are wrong

| Rule | Needs types | Purpose |
|---|---|---|
| `eslint/no-compare-neg-zero` | no | x === -0 is true for 0 as well. |
| `eslint/no-cond-assign` | no | An assignment in a condition is usually a mistyped comparison. |
| `eslint/no-constant-binary-expression` | no | A binary expression with a constant outcome, such as !x == null, is a mistake. The compiler rejects only the forms that its types show. |
| `eslint/no-constant-condition` | no | A condition with a constant value makes a branch dead. |
| `eslint/no-dupe-else-if` | no | An else if with the condition of an earlier branch never runs. |
| `eslint/no-duplicate-case` | no | A duplicate case label never runs. |
| `eslint/no-loss-of-precision` | no | A number literal that does not fit a double is rounded. |
| `oxc/bad-char-at-comparison` | no | charAt returns a one-character string, so a longer comparison is always false. |
| `oxc/bad-comparison-sequence` | no | a == b == c compares a boolean with c. The compiler rejects it only when the types differ. |
| `oxc/bad-min-max-func` | no | Math.min and Math.max combined so that one bound always wins give a constant. |
| `oxc/bad-object-literal-comparison` | no | Comparing with a fresh object literal is always false. |
| `oxc/const-comparisons` | no | A pair of comparisons that cannot both hold, or that always hold. |
| `oxc/double-comparisons` | no | Two comparisons that one operator replaces. |
| `unicorn/prefer-set-size` | no | Converting a Set to an array to read its length wastes the copy. |
| `unicorn/prefer-string-starts-ends-with` | no | A regular expression that only tests the start or end of a string says less than startsWith or endsWith. |

#### Calls and APIs used wrongly

| Rule | Needs types | Purpose |
|---|---|---|
| `eslint/no-caller` | no | arguments.callee and caller throw in strict mode. |
| `eslint/no-eval` | no | eval runs a string as code. |
| `eslint/no-debugger` | no | A debugger statement left in the source. |
| `eslint/no-iterator` | no | The legacy `__iterator__` property is not read by the language. |
| `eslint/no-global-assign` | no | Assigning to a global name changes it for every module. The compiler accepts the assignment to a global function. |
| `eslint/no-shadow-restricted-names` | no | A name such as undefined or NaN bound as a parameter shadows the global. |
| `eslint/no-invalid-regexp` | no | A string passed to RegExp that is not a valid pattern fails at run time. |
| `eslint/no-control-regex` | no | A control character in a pattern is almost always a mistake. |
| `eslint/no-empty-character-class` | no | A pattern with [] matches nothing. |
| `eslint/no-misleading-character-class` | no | A character class with a combined or surrogate character does not match what it shows. |
| `eslint/no-irregular-whitespace` | no | An invisible space in the source is a bug that cannot be seen. |
| `eslint/no-nonoctal-decimal-escape` | no | The escapes `\8` and `\9` are legacy forms that mean only the digit. |
| `eslint/no-sparse-arrays` | no | An array literal with an empty slot is usually an extra comma. |
| `eslint/no-unsafe-finally` | no | return, throw, break, or continue in finally replaces the result of try and catch. |
| `eslint/no-unsafe-optional-chaining` | no | Using the result of an optional chain where undefined throws, such as a call or a spread. |
| `eslint/for-direction` | no | A for loop whose counter moves away from its limit never ends. |
| `eslint/require-yield` | no | A generator without yield is a plain function. |
| `eslint/no-ex-assign` | no | Assigning to the caught error loses it. |
| `oxc/bad-array-method-on-arguments` | no | arguments is not an array, so an array method on it fails. |
| `oxc/bad-match-all-arg` | no | matchAll with a pattern that has no g flag throws. |
| `oxc/bad-replace-all-arg` | no | replaceAll with a pattern that has no g flag throws. |
| `oxc/number-arg-out-of-range` | no | An argument outside the range that toString, toFixed, or a similar method accepts throws. |
| `oxc/uninvoked-array-callback` | no | map on new Array with a size skips every empty slot, so the callback never runs. |
| `unicorn/no-new-array` | no | new Array with one argument is a length, or an element, depending on its type. |
| `unicorn/no-invalid-fetch-options` | no | A fetch call with a body on GET or HEAD throws. |
| `unicorn/no-invalid-remove-event-listener` | no | removeEventListener with a fresh function removes nothing. |

#### Left off

Rules the compiler already rejects, which are left off. The fixture is the shortest code that breaks the rule, and each fails `tsc -p tsconfig.json` with the code shown:

| Rule | Compiler result |
|---|---|
| `eslint/constructor-super` | TS2377 |
| `eslint/getter-return` | TS2378 |
| `eslint/no-class-assign` | TS2629 |
| `eslint/no-const-assign` | TS2588 |
| `eslint/no-delete-var` | TS1102 |
| `eslint/no-dupe-class-members` | TS2393 |
| `eslint/no-dupe-keys` | TS1117 |
| `eslint/no-func-assign` | TS2630 |
| `eslint/no-import-assign` | TS2540 |
| `eslint/no-new-native-nonconstructor` | TS7009 |
| `eslint/no-obj-calls` | TS2349 |
| `eslint/no-setter-return` | TS2408 |
| `eslint/no-this-before-super` | TS17009 |
| `eslint/no-unsafe-negation` | TS2322 |
| `eslint/no-with` | TS1101 |
| `eslint/use-isnan` | TS2845 |
| `eslint/valid-typeof` | TS2367 |
| `typescript/no-duplicate-enum-values` | TS1294 from `erasableSyntaxOnly` on the enum itself |
| `typescript/no-unnecessary-parameter-property-assignment` | TS1294 from `erasableSyntaxOnly` on the parameter property |
| `typescript/prefer-namespace-keyword` | TS1540 |

Rules the compiler rejects only in some forms, which stay. The first fixture is rejected and the second is accepted:

| Rule | Rejected by the compiler | Accepted by the compiler, and reported by the rule |
|---|---|---|
| `eslint/no-constant-binary-expression` | `x === {}` as TS2839 | `!x == null` |
| `oxc/bad-comparison-sequence` | `a == b == c` on numbers as TS2367 | the same on booleans |
| `eslint/no-unsafe-optional-chaining` | `(a?.b)()` on a typed value as TS2722 | the same on an `any` value |
| `typescript/no-misused-promises` | a Promise in a condition as TS2801 | an async callback passed to `forEach` |

One rule is left off for a duplicate inside Oxlint: `unicorn/no-unnecessary-await`, which `typescript/await-thenable` covers.

Not enabled, with the reason:

| Rule or group | Reason |
|---|---|
| Every category as a group | A rule of `suspicious`, `pedantic`, `restriction`, or any other category joins only by name, with a purpose, as the rules of the first groups did. `nursery` is also unstable |
| Style and layout rules | Oxfmt owns layout, and a rule that rewrites or reports layout would be a second reporter |
| `typescript/no-non-null-assertion`, `typescript/no-unsafe-type-assertion` | See the findings in the comparison |
| `vitest/expect-expect`, `vitest/no-focused-tests` | The runner reports both defects, as [T4] decides |
| `n/no-unsupported-features/node-builtins` | [T1] decides to leave it out |

### Type check

| Item | Decision |
|---|---|
| Settings | Exactly those of [T2]. `tsconfig.json` at the root already holds them, and `tsc --showConfig -p tsconfig.json` prints every option of the strictness table of [T2] with its chosen value |
| Command | `tsc -p tsconfig.json`, which sets `noEmit` [T3] |
| Files checked | `include` is `["src", "*.config.ts"]`. `src` holds the sources and the unit and type-level tests. `*.config.ts` covers a configuration file written in TypeScript at the root. No such file exists today, and `tsc` exits 0 with the pattern in place |
| Configuration files in JavaScript | Not checked, and `allowJs` and `checkJs` stay off. They are `commitlint.config.js` and `vitest.config.js` today |
| Fixtures | Not checked by the normal gate. A fixture that needs the compiler brings its own `tsconfig.json`, as `fixtures/types-failing` does |
| Unreachable code and unused labels | `allowUnreachableCode` and `allowUnusedLabels` stay unset, so Oxlint reports them |
| Unused locals and parameters | `noUnusedLocals` and `noUnusedParameters` stay off, so Oxlint reports them, as [T2] decides |

The type check Issue changes `tsconfig.json` and `tsconfig.build.json` together: the build configuration sets `include` to `["src"]`, so that a root `*.config.ts` never reaches the emit.

### Format

`.oxfmtrc.json` holds one key and no option:

```json
{ "ignorePatterns": ["**/*.md", "fixtures/**"] }
```

| Item | Decision |
|---|---|
| Formatted | Every file that Oxfmt supports and Git tracks, minus the exclusions. Today that is the files with the extensions `.ts`, `.js`, `.json`, and `.yml` |
| Excluded | `**/*.md`, so that a table cell never moves its neighbors, and `fixtures/**`, so that a format fixture can be misformatted on purpose |
| Excluded by default | `.gitignore` entries such as `dist`, `coverage`, and `node_modules`, and the lockfile, which Oxfmt skips [S5] |
| Options | None. The defaults of Oxfmt hold, and the current sources already match them. `sortPackageJson` stays on, so the first format run reorders the keys of `package.json` and expands its one-line objects |
| Commands | `oxfmt` writes, and `oxfmt --check` never writes, as [T3] fixes |

A file that matches `ignorePatterns` cannot be formatted even when it is named [S5]. A harness case for an unformatted fixture therefore runs `oxfmt --check` with `-c` pointing to a configuration that does not ignore `fixtures`, and it takes the rejection from the text `Format issues`.

### Dead code

`knip.json`:

```json
{
  "$schema": "https://unpkg.com/knip@6/schema.json",
  "entry": ["src/index.ts", "src/main.ts"],
  "project": ["src/**/*.ts"],
  "exclude": ["unresolved"]
}
```

| Item | Decision |
|---|---|
| Entry points | `src/index.ts`, the library entry of [T5], and `src/main.ts`, the run entry of [T3]. Knip adds the test files by its Vitest plugin [S6] |
| Public exports | An export of an entry file is never reported, which is the default, and `includeEntryExports` stays off [S7]. Every other export must have a user, which can be a test |
| Scope | `project` is `src/**/*.ts`, so the fixtures are never scanned. The configuration has no `ignore` entry and ignores nothing |
| Issue types | Every type Knip reports by default, except `unresolved`. The compiler is the only reporter of an import that does not resolve [S8] [S9] |
| Fixtures | A fixture for the gate holds its own `package.json` and sources, and the harness runs Knip on it with `--directory` |
| Limit | An export that only a test imports counts as used, and the gate does not report it |

### Reporters of each defect

| Defect | The only reporter | What stays quiet about it |
|---|---|---|
| Layout | Oxfmt | Oxlint enables no style or layout rule |
| Type error | `tsc` | Oxlint `typeCheck` is unset, and Knip excludes `unresolved` |
| Unused local or parameter | Oxlint `eslint/no-unused-vars` | `noUnusedLocals` and `noUnusedParameters` are off |
| Unreachable code, unused label | Oxlint | `allowUnreachableCode` and `allowUnusedLabels` are unset |
| A defect that the compiler rejects in every form | `tsc` | The 20 Oxlint rules above are left off |
| Unused file, export, or dependency | Knip | Oxlint has no rule for the exports of a file |
| Syntax that type stripping rejects | The `strip-types` script of [T3] | `tsc` and Oxlint accept it |
| A skipped test | Oxlint `vitest/no-disabled-tests` | The runner has no option for it |
| A focused test, an assertion-free test | The Vitest runner [T4] | `vitest/no-focused-tests` and `vitest/expect-expect` stay off |

Why this one:

- The allowlist is the only rule set in which every enabled rule has a purpose in one table, and the only one that no Oxlint upgrade changes without an edit of this record.
- Leaving off the 20 rules that the compiler rejects costs no detection, and it removes a second report of one defect.
- Markdown tables are the main content of the records, and padding them to the widest cell turns a one-cell edit into a rewrite of the table.
- Naming the entries and the project in `knip.json` records the contract of [T5] and [T3], and a fixture directory never enters the scan.

Consequences:

- The format Issue adds `.oxfmtrc.json`, the scripts `format` and `format:check`, and a one-time reformat of the files that no longer match. Today those are `package.json` alone [I1].
- The type check Issue changes `tsconfig.json` and `tsconfig.build.json` as above, adds the `typecheck` script, and keeps `strip-types` as its own gate [I2].
- The lint Issue writes `.oxlintrc.json` with the rows of the table, and its harness case checks the rule name in the output. A named file under `ignorePatterns` makes Oxlint print `No files found to lint` and exit 1, so the exit code alone does not show that the rule fired [I3] [I5].
- The dead code Issue writes `knip.json`, and its three harness cases run Knip on a fixture directory with `--directory` [I4].
- An Oxlint upgrade can change the results of the type-aware rules [T1]. It goes through a reviewed change, and a rule that the upgrade renames or removes is edited in this record first.
- A change to the rule table is an edit of this record and of `.oxlintrc.json` together.

## Checks

Each check ran on 2026-12-15 on a copy of the repository tree, and none of the fixtures is committed.

| What | Result |
|---|---|
| `oxlint --rules -f json` names every rule of the table | All 102 exist. 91 are in the `correctness` category, 8 in `pedantic`, 2 in `restriction`, and 1 in `suspicious`. 25 need type information [S4] |
| Rule counts of the candidates | The default plugins with the default category enable 111 rules. With the four plugins, `correctness` enables 128, `correctness` and `suspicious` enable 173, and the three categories with `pedantic` enable 282 |
| The configuration enables exactly the table | `oxlint --rules` marks 102 rules as enabled, and they are the rows of the table. `oxlint --print-config` lists the same 102 rules, with the `eslint/` prefix dropped from the core rules |
| The configuration passes on the current tree | `oxlint --deny-warnings` exits 0 on 7 files with 102 rules. The files are the five in `src` and the two root configuration files |
| One fixture per rule of the four topics, run through the configuration of this record | `no-floating-promises`, `no-misused-promises`, `await-thenable`, `return-await`, `use-unknown-in-catch-callback-variable`, `no-explicit-any`, the five `no-unsafe-*` rules, `no-unnecessary-type-assertion`, `switch-exhaustiveness-check` with and without a `default`, `vitest/no-disabled-tests`, and `eslint/no-unused-vars` each exit 1 and name their rule |
| One fixture per rule of the table | Every one of the 102 rules exits 1 on its own fixture, with only that rule denied |
| The compiler on the same fixtures | `tsc` exits 0 on all of them |
| The 20 left-off rules | Each fixture fails `tsc` with the code in the table above |
| The four rules kept in part | The second fixture of each exits 0 under `tsc` and exits 1 under Oxlint |
| `eslint/no-unused-vars` with its defaults | It reports an unused local, and skips an unused parameter that comes before a used one and a parameter named with a leading underscore, as [T1] states |
| `vitest/no-disabled-tests` on other forms | It reports `.skip`, `describe.skip`, and a test with no body. It reports none of `.todo`, `skipIf`, `runIf`, and `ctx.skip()` |
| `oxfmt --check` with defaults on the tree | It reports the six decision records, whose tables it pads, and `package.json` |
| `oxfmt --check` with the `ignorePatterns` of this record | It reports `package.json` alone, and after one `oxfmt` run it exits 0 |
| `oxfmt --check` on a named file under `ignorePatterns` | It exits 2 with `Expected at least one target file`. With `-c` pointing to a configuration with no such pattern, it exits 1 with `Format issues` |
| `oxlint` on a named file under `ignorePatterns` | It prints `No files found to lint` and exits 1. With `-c` pointing to a configuration with no such pattern, it exits 1 and names the rule |
| `tsc` with `include` of `["src", "*.config.ts"]` | Exits 0 with no such file, and exits 1 on a `*.config.ts` with a type error. `tsc -p tsconfig.build.json` fails with TS6059 once a root `*.config.ts` exists |
| `knip` with no configuration | It reports the two fixture files as unused files |
| `knip` with the configuration above | Exits 0 on the current tree, reports an unused file and an unused export of a non-entry file, and reports no export of `src/index.ts` or `src/main.ts` |
| `knip` with `unresolved` not excluded | It reports `./nope.ts` as an unresolved import beside the TS2307 of `tsc` |
| `knip --directory` on a fixture directory | It reports the unused export of the fixture and exits 1 |
| `eslint/no-unreachable`, `eslint/no-unused-labels` on code the compiler accepts | Both report, and `tsc` exits 0 |

Not verified:

- Windows and Linux, because the checks ran on macOS only.
- The pinned pnpm 12.26.0 beyond the install of the check copy, and any GitHub Actions run.
- A fixture for every way a rule can be broken. Each rule ran on one violating fixture, and the purposes in the table come from the rule index [S11] and the rule pages, not from a wider run.
- The behavior of the rules on code that the template does not hold yet, such as classes with decorators of a later record, or a larger codebase. The sample holds five files.
- Run time. The sample is too small for a timing to mean anything.
- Oxlint with `tsrs` installed. Installing it switches the backend [S4], and this record does not install it.
- Whether the rule `typescript/no-unsafe-assignment` and its neighbors produce noise on a codebase that parses untyped data. The sample parses none.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| An allowlist of lint rules | The table lags the rules that Oxlint adds by more than one release, or keeping it costs more review time than it saves | The `correctness` category at error, with the left-off rules set to `off` and the rules of the first groups added by name. Its rows then need a purpose table for the category as a whole |
| 20 rules left off | The compiler stops rejecting a fixture of the table of left-off rules under a new release, or `erasableSyntaxOnly` is turned off | The rule back in the table, with its row |
| Four rules kept in part | The compiler rejects the second fixture of a row | The rule left off, with its row moved to the table of left-off rules |
| `no-non-null-assertion` and `no-unsafe-type-assertion` not enabled | An Issue reports an unsound assertion that no enabled rule caught | The rule in the table, with a purpose |
| `suspicious`, `pedantic`, `style`, and `restriction` categories off | A rule of them has a purpose that a record or an Issue asks for | That rule alone in the table. The category stays off |
| `vitest/no-disabled-tests` and review for the other skip forms | A lint rule or a runner option reports `.todo`, `skipIf`, `runIf`, or a skip inside a test | That rule or option, with the review row of [T4] removed |
| `include` of `["src", "*.config.ts"]` | A configuration file of another extension must be type checked, or the template moves its configuration files to JavaScript for good | `include` with that pattern, or `checkJs` for the JavaScript files with its own spike |
| `allowUnreachableCode` and `allowUnusedLabels` unset | Oxlint drops `eslint/no-unreachable` or `eslint/no-unused-labels`, or the rule stops failing the fixture | The two options set to false, with both Oxlint rules removed from the table |
| Markdown not formatted | Oxfmt gains an option that keeps a table cell edit local, or the records stop using wide tables | `**/*.md` removed from `ignorePatterns`, followed by a one-time reformat |
| `sortPackageJson` on | The sorted order hides a change in review twice, or the formatter moves to Prettier, as [T1] allows | `sortPackageJson` set to false, and then the order of the file as written |
| `fixtures/**` ignored by the format and lint configuration | The harness cannot reach a fixture through `-c` in a tool | The fixture directory left out by the script's path arguments instead of by the configuration |
| Knip with named entries and project | A second entry point or a second package joins the template | The entry added to `entry`, or Knip workspaces by a new record |
| `unresolved` excluded from Knip | `tsc` stops reporting unresolved imports, or Knip reports one that `tsc` accepts | `unresolved` removed from `exclude` |
| Entry exports left alone | A second public entry point has an export that nothing should keep | `includeEntryExports` on, with the public exports tagged for Knip [S7] |

## Sources

All sources were accessed on 2026-12-15.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| T1 | docs/decisions/t1-toolchain.md in this repository | not applicable | The tool per duty, the pinned versions, one reporter per defect, the rule `eslint/no-unused-vars` at error, and the gap for Node.js built-in APIs |
| T2 | docs/decisions/t1-typescript.md in this repository | not applicable | The strictness options and `noUnusedLocals` and `noUnusedParameters` off |
| T3 | docs/decisions/t2-layout.md in this repository | not applicable | Script names, their guarantees, the run entry, and the order of `check` |
| T4 | docs/decisions/t3-testing.md in this repository | not applicable | The test rules, `vitest/no-disabled-tests`, and the rules that the runner reports |
| T5 | docs/decisions/t1-package.md in this repository | not applicable | The library entry |
| S1 | https://oxc.rs/docs/guide/usage/linter/config-file-reference.html | 2026-12-15 | `categories`, `plugins` overwriting the base set, `ignorePatterns`, `options.typeAware`, and individual rules overriding a category |
| S2 | https://oxc.rs/docs/guide/usage/linter/cli.html | 2026-12-15 | The categories, `correctness` as the default, and `--deny-warnings` |
| S3 | https://oxc.rs/docs/guide/usage/linter/ignore-files.html | 2026-12-15 | Files matched by `.gitignore` skipped, and `ignorePatterns` |
| S4 | https://oxc.rs/docs/guide/usage/linter/type-aware.html | 2026-12-15 | Type-aware linting through `options.typeAware`, the need for `oxlint-tsgolint`, and `tsrs` taking over when installed |
| S5 | https://oxc.rs/docs/guide/usage/formatter/ignore-files.html | 2026-12-15 | `ignorePatterns`, a matching file not formatted even when named, `.gitignore` and `node_modules` ignored |
| S6 | https://knip.dev/explanations/entry-files | 2026-12-15 | The default entry and project patterns, custom values replacing them, plugins adding entries, and `.gitignore` respected |
| S7 | https://knip.dev/reference/configuration | 2026-12-15 | `entry`, `project`, `exclude` as a root option, `ignore`, and `includeEntryExports` |
| S8 | https://knip.dev/reference/issue-types | 2026-12-15 | Unresolved imports as an issue type |
| S9 | https://knip.dev/features/rules-and-filters | 2026-12-15 | `exclude` in the configuration file |
| S10 | https://www.typescriptlang.org/tsconfig/ | 2026-12-15 | `allowUnreachableCode` and `allowUnusedLabels` giving editor hints by default and errors when false |
| S11 | https://oxc.rs/docs/guide/usage/linter/rules.html | 2026-12-15 | The rule index with the source, category, and default of each rule |
| I1 | https://github.com/maro114510/typescript-template/issues/25 | 2026-12-15 | The format gate Issue, which takes its file types and exclusions from this record |
| I2 | https://github.com/maro114510/typescript-template/issues/26 | 2026-12-15 | The type check gate Issue, which asks for test files and TypeScript configuration files to be checked |
| I3 | https://github.com/maro114510/typescript-template/issues/27 | 2026-12-15 | The lint gate Issue, which enables the rules of this record and fails on any warning |
| I4 | https://github.com/maro114510/typescript-template/issues/28 | 2026-12-15 | The dead code gate Issue, which takes its configuration from this record |
| I5 | https://github.com/maro114510/typescript-template/issues/22 | 2026-12-15 | The harness Issue, which keeps the fixtures out of every normal gate |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-15: `oxfmt@0.81.0`, `oxlint@1.96.0`, `oxlint-tsgolint@7.0.2009`, `knip@6.52.0`, `typescript@7.0.2`.
