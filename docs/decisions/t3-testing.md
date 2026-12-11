# T3: Test rules and coverage thresholds

Status: decided on 2026-12-11.

The test tools are already chosen: Vitest runs the tests and its V8 provider measures coverage [T3]. This record does not choose them again. It decides how tests are written, where they sit, what coverage counts, and the threshold for each of the four coverage metrics. The Issues of the test gates follow it: unit tests in `check` [I1], the coverage threshold [I2], the gate harness [I3], and type-level tests [I4].

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. Two records of this repository are cited by tag: the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [T3], and the layout and script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [T5]. The Vitest pages cited were read at version 5.1.2, the version [T3] pins.

No spike was run for this record, as the Issue allows. [T3] already shows a coverage threshold of 100 on all four metrics rejecting an untested function with the chosen tools.

## Candidates

### Thresholds

| Candidate | What it is |
|---|---|
| 100 on all four metrics | Lines, branches, functions, and statements each at 100 percent |
| A percentage below 100 | For example 80 or 90 on each metric, a common starting point |
| A count of uncovered items | A negative threshold, read as the largest number of uncovered items allowed [S1] |
| A ratchet | `thresholds.autoUpdate`, which raises the configured values whenever coverage improves [S1] |
| No threshold | Coverage is reported and never fails a run |

### What coverage counts

| Candidate | What it is |
|---|---|
| Imported files only | The Vitest default: only files that a test imported appear in the report [S1] [S2] |
| Every source file | `coverage.include` names the source files by pattern, so a file that no test imports appears with zero coverage [S2] |

### How code leaves the measured set

| Candidate | What it is |
|---|---|
| A list of excluded paths in this record | `coverage.exclude` holds patterns that this record names, and nothing else [S1] |
| Ignore hints in the source | Comments such as `/* v8 ignore next */` that remove a line, branch, function, or whole file from the report [S2] |

### How a run entry is checked

| Candidate | What it is |
|---|---|
| Excluded as a thin entry point | `src/main.ts` leaves the measured set, and the smoke run executes it |
| Measured through a test | A test imports `src/main.ts` and asserts what it printed |

### Where the testing rules are enforced

| Candidate | What it is |
|---|---|
| The test runner | Vitest options that fail the run, such as `allowOnly` [S4] and `expect.requireAssertions` [S5] |
| The linter | Oxlint rules of its `vitest` plugin, such as `vitest/no-disabled-tests` [S7] |
| Review only | A written rule with no tool behind it |

## Comparison

The criteria come from the Issue: a threshold with a reason for each metric, every source file counted, only generated output and thin entry points excluded, and tests that cover normal, error, and boundary cases with no assertion-free test, no `.only`, no `.skip`, and no retry that hides flakiness.

### Thresholds

| Criterion | 100 on all four | Below 100 | Count of uncovered items | Ratchet | None |
|---|---|---|---|---|---|
| A new untested line fails `check` | Yes | Only when it pushes the total under the line. The allowance grows with the code: at 90, a project of 1,000 statements may leave 100 untested | Yes at 0, which is the same as 100. Above 0, the same allowance in a fixed size | Only when it lowers coverage below the last raised value | No |
| A reviewer can tell which code is untested | Yes, there is none | No, the report must be read file by file | Same as below 100 | Same as below 100 | No |
| Fits a template whose sample is a few lines | Yes. A few tests reach 100 | One uncovered line of so small a sample moves the total by several points, so the value says little until the code grows | Yes at 0 | Starts wherever the first run lands | Yes |
| Keeps a gate from changing tracked files, as [T5] requires | Yes | Yes | Yes | No. It rewrites the configuration file during the run [S1] | Yes |

### What coverage counts

| Criterion | Imported files only | Every source file |
|---|---|---|
| A source file that no test imports lowers coverage | No, it is not in the report [S2] | Yes, it appears with zero coverage [S2] |
| Configuration needed | None | One `coverage.include` pattern |

### How code leaves the measured set

| Criterion | List in this record | Ignore hints |
|---|---|---|
| Every exclusion is reviewed in one place | Yes | No, each hint sits in the code it hides |
| AGENTS.md forbids padding coverage by excluding code | Kept, because the list is closed and each entry has a reason here | Broken, since any line can be hidden without a decision |

### How a run entry is checked

| Criterion | Excluded as a thin entry point | Measured through a test |
|---|---|---|
| What runs it | The smoke job, which runs `pnpm run start` on macOS and Windows | A test that imports the file, so the print happens while the module loads |
| What a test would assert | Nothing beyond what the library tests already assert | The printed text, captured by a spy on `console.log` |
| Risk | Logic added to the file later escapes the threshold, unless the file stays thin by rule | The test depends on module load order and on a global spy |

### Where the testing rules are enforced

| Rule | Test runner | Linter | Review only |
|---|---|---|---|
| No assertion-free test | `expect.requireAssertions` fails every test that ran no `expect` call, including one whose assertion sits on a path that did not run [S5] | `vitest/expect-expect` reports a test with no assertion call in its body [S7] | Misses some |
| No `.only` | `allowOnly: false` fails the run on every machine. Its default fails it only on CI [S4] | `vitest/no-focused-tests` [S7] | Misses some |
| No `.skip` | No option fails a run on a skipped test | `vitest/no-disabled-tests` reports `.skip`, `xit`, `xtest`, and a test with no body [S7] | Misses some |
| No retry | `retry` defaults to 0, and the configuration can leave it there [S6]. A test file can still set `retry` per test or suite [S6] | No rule found | The only check for a per-test `retry` |

[T3] keeps one reporter per defect. The runner and the linter each catch some of these, so each defect goes to the one tool that catches it best.

## Decision

### Thresholds

| Metric | Threshold | Reason |
|---|---|---|
| Statements | 100 | An unrun statement is behavior that no test specifies. [T3] leaves calls to Node.js APIs newer than the consumer minimum to the run on the minimum, and that run finds only calls that a test executes. At 100, every call is executed |
| Branches | 100 | Error and boundary cases live in branches. Below 100, an error path can ship with no test, which is the case the testing rules below forbid |
| Functions | 100 | A function that no test calls is untested even when the file around it is covered. The dead-code gate finds an unused export, and not an exported function that some module references and no test calls |
| Lines | 100 | It is the metric a reader looks at first in the report. At 100 it agrees with the statement threshold, so the report and the gate never disagree |

Rules for the thresholds:

- The thresholds are global. `perFile` stays off, because at 100 every file must already reach 100 for the total to reach it [S1].
- `autoUpdate` stays off, because a gate in `check` never changes a tracked file [T5].
- The same values hold for the template and for a repository generated from it. A generated repository starts at 100 on its first commit, and keeping 100 costs less than reaching it later.
- A repository that lowers a threshold does it in a decision record of its own, with the metric, the new value, and the code that cannot reach 100.

### What coverage counts

| Item | Decision |
|---|---|
| Measured files | Every `.ts` file under `src`, named by `coverage.include`, so a file that no test imports is counted at zero [S2] |
| Test files | Not source. Vitest adds its test file patterns to the coverage exclusions by itself [S3] |
| Generated output | `dist` and `coverage` sit outside `src` [T5], so the include pattern never reaches them. A generator that writes into `src` adds its output to the list below in the Issue that adds it |
| Thin entry points | Excluded. A file is a thin entry point only when it calls the library with fixed input and prints the result, and declares no function and holds no branch. Today that is `src/main.ts` [T5] alone. The smoke job runs it on macOS and Windows |
| Ignore hints | Not allowed. No `v8 ignore` or `istanbul ignore` comment appears in the source [S2] |

The complete list of paths excluded from coverage:

| Path | Why |
|---|---|
| `src/main.ts` | The run entry, a thin entry point by the definition above |

No other path leaves the measured set. A path joins the list only through an edit of this record that gives its reason.

### Where tests sit

| Item | Decision |
|---|---|
| Unit tests | `src/**/*.test.ts`, next to the file they test. Vitest finds them with its default include [S3], and `tsconfig.build.json` already leaves them out of the build |
| Type-level tests | `src/**/*.test-d.ts`, the default pattern of the Vitest type check mode [S8], also left out of the build |
| Imports | Tests import `test`, `expect`, and the other test functions from `vitest`. `globals` stays at its default, false [S9] |
| Fixtures of the gate harness | Outside `src`, so that no normal gate and no coverage run reaches them [I3] |

### Testing rules

Every exported function or behavior has tests for these cases:

| Case | What the test shows |
|---|---|
| Normal | A typical valid input and its expected result |
| Boundary | The edges of each input: empty, smallest, largest, and the values on both sides of each limit the code checks |
| Error | Every way the function can fail, with the error it raises or returns. A function that cannot fail has no error case |

Forbidden, with the tool that enforces each:

| Forbidden | Enforced by |
|---|---|
| A test that asserts nothing | `expect.requireAssertions: true` in the Vitest configuration [S5]. Tests assert with Vitest's `expect`, because `node:assert` and other assertion libraries do not count, and the test fails [S5] |
| `.only` on a test or suite | `allowOnly: false` in the Vitest configuration, so a focused test fails the run locally as on CI [S4] |
| `.skip`, `xit`, `xtest`, or a test without a body | `vitest/no-disabled-tests` at `error` in the lint gate [S7] |
| `.todo`, `skipIf`, `runIf`, and a skip called inside a test | Review. The rule page shows no example of these forms [S7], and whether the rule reports them is unverified |
| A retry, through `retry` in the configuration, the `--retry` flag, or a `retry` option on a test or suite | The configuration and scripts leave `retry` at its default of 0 [S6]. A per-test or per-suite `retry` is caught in review |
| A test that passes with no test files found | `passWithNoTests` stays at its default, false [S10] |

A test that fails only sometimes is fixed, by controlling the time, randomness, or ordering it depends on, or it is deleted with a reason in the commit. It is never retried or skipped to keep `check` green.

Why this one:

- 100 is the only threshold under which a single untested line fails `check`, and the only one a reviewer can trust without reading the report.
- Counting every file under `src` is the only way a file that no test imports lowers coverage [S2].
- A closed list in this record keeps every exclusion visible and reviewed, as AGENTS.md requires.
- `src/main.ts` holds no logic of its own, and the smoke job already runs it, so a test that imports it for its print would add a global spy and no new assertion about the library.
- Each forbidden form goes to the tool that catches it with no second reporter, as [T3] requires.

Consequences:

- The unit test Issue writes the Vitest configuration with `allowOnly: false` and `expect.requireAssertions: true`, and tests for the sample's normal, error, and boundary cases [I1]. Its criterion asks for an error case, so the sample needs a way to fail.
- The coverage Issue sets the four thresholds to 100, `coverage.include` to the `.ts` files under `src`, and `coverage.exclude` to the list above and nothing else [I2].
- The gate harness Issue keeps its fixture directory outside `src` [I3].
- The type-level test Issue writes its tests as `src/**/*.test-d.ts` [I4]. Whether `expect.requireAssertions` affects the type check mode is unverified, and that Issue checks it.
- The static analysis record turns on `vitest/no-disabled-tests` at `error` [I5]. It does not add `vitest/expect-expect` or `vitest/no-focused-tests`, because the runner already reports those defects.
- Code that no public interface can reach, such as a defensive branch, is removed or made reachable. It is never hidden with an ignore hint.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| 100 on all four metrics | A generated repository takes in code that cannot reach 100 through its public interface, such as a branch for a platform that CI does not run | A decision record of that repository, with the metric and the lower value, or a glob-pattern threshold for the files concerned [S1] |
| 100 on branches | The V8 provider reports a branch in the source that no input can reach, and the Vitest maintainers confirm it as a limitation with no fix within 30 days [S2] | A count of uncovered branches equal to the confirmed ones, recorded here |
| `src/main.ts` excluded | The file gains a function or a branch, or the smoke job stops running `start` | Measure it, through a test that imports it and asserts what it printed |
| Ignore hints not allowed | Never inside this template. A generated repository that needs one records it in a decision record of its own | Not applicable |
| `expect.requireAssertions` as the check for assertion-free tests | A Vitest release removes the option, or it breaks the type check mode with no fix within 30 days | `vitest/expect-expect` at `error` in the lint gate [S7] |
| `allowOnly: false` as the check for `.only` | A Vitest release removes the option | `vitest/no-focused-tests` at `error` in the lint gate [S7] |
| Review for `.todo` and conditional skips | A lint rule or a runner option reports them, as a spike shows | That rule or option |

## Sources

All sources were accessed on 2026-12-11.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| T3 | docs/decisions/t1-toolchain.md in this repository | not applicable | Vitest and its V8 provider, one reporter per defect, the spike of a threshold at 100, and the gap for Node.js APIs newer than the minimum |
| T5 | docs/decisions/t2-layout.md in this repository | not applicable | `src`, `dist`, and `coverage`, the run entry `src/main.ts`, and gates that never change tracked files |
| S1 | https://vitest.dev/config/coverage | 2026-12-11 | `coverage.include` and its default, `coverage.exclude`, positive and negative thresholds, `perFile`, `autoUpdate`, and glob-pattern thresholds |
| S2 | https://vitest.dev/guide/coverage | 2026-12-11 | Only imported files in the report by default, `coverage.include` to count uncovered files, V8 remapping as accurate as Istanbul, and the ignore hints |
| S3 | https://vitest.dev/config/include | 2026-12-11 | The default test file pattern, and test files added to the coverage exclusions |
| S4 | https://vitest.dev/config/allowonly | 2026-12-11 | `allowOnly`, its default of failing only on CI, and `false` failing everywhere |
| S5 | https://vitest.dev/config/expect | 2026-12-11 | `expect.requireAssertions`, and other assertion styles not counting |
| S6 | https://vitest.dev/config/retry | 2026-12-11 | `retry`, its default of 0, the `--retry` flag, and the per-test and per-suite override |
| S7 | https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-disabled-tests.html, https://oxc.rs/docs/guide/usage/linter/rules/vitest/no-focused-tests.html, and https://oxc.rs/docs/guide/usage/linter/rules/vitest/expect-expect.html | 2026-12-11 | The Oxlint `vitest` plugin rules and the forms each reports |
| S8 | https://vitest.dev/config/typecheck | 2026-12-11 | The default pattern of type-level test files |
| S9 | https://vitest.dev/config/globals | 2026-12-11 | `globals` defaulting to false |
| S10 | https://vitest.dev/config/passwithnotests | 2026-12-11 | `passWithNoTests` defaulting to false |
| I1 | https://github.com/maro114510/typescript-template/issues/20 | 2026-12-11 | The unit test Issue and its normal, error, and boundary cases |
| I2 | https://github.com/maro114510/typescript-template/issues/21 | 2026-12-11 | The coverage Issue, counting files no test imports and excluding only what this record lists |
| I3 | https://github.com/maro114510/typescript-template/issues/22 | 2026-12-11 | The gate harness Issue, keeping fixtures out of every normal gate |
| I4 | https://github.com/maro114510/typescript-template/issues/23 | 2026-12-11 | The type-level test Issue |
| I5 | https://github.com/maro114510/typescript-template/issues/24 | 2026-12-11 | The static analysis rules record |

Versions named in this record, each checked with `npm view <package>@<version> version` on 2026-12-11: `vitest@5.1.2`.
