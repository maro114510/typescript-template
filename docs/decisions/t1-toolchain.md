# T1: One tool per quality duty

Status: decided on 2026-12-06. On 2026-12-07 [T1] lowered the consumer minimum to Node.js 24.15.0, and [T2] moved `@types/node` to 24.19.4. Where this record names Node.js 26.13.0 as the consumer minimum or `@types/node` 26.6.11, [T1] and [T2] take precedence. The spikes below ran only on Node.js 26.13.0 with `@types/node` 26.6.11, and were not repeated on the lowered minimum. On 2026-12-11 the section on Node.js APIs newer than the consumer minimum was added, with its own spike.

Every external claim below carries a source tag such as [S1]. The Sources section maps each tag to a URL and the date it was accessed. The runtime, package manager, and Node.js versions come from [docs/decisions/t1-runtime.md](t1-runtime.md), tagged [T1]. The compiler and its settings come from [docs/decisions/t1-typescript.md](t1-typescript.md), tagged [T2]. Tool versions were checked against the npm registry on 2026-12-06 [S18].

## Candidates

### Shapes

| Shape | Format | Lint | How it is run |
|---|---|---|---|
| Integrated: Vite+ | Oxfmt | Oxlint | One `vite-plus` package and its `vp` command, which also runs Vitest, tsdown, and the commit hooks [S1] |
| Separate: Oxc tools used directly | Oxfmt | Oxlint with the `oxlint-tsgolint` backend | Each tool is its own package with its own command and configuration |
| Separate: Biome | Biome | Biome | One `@biomejs/biome` package for both duties |
| Separate: ESLint | Prettier | ESLint with typescript-eslint | Three packages, and the compiler API of TypeScript 6 [T2] |

### Tools per duty

| Duty | Candidates, with the version checked |
|---|---|
| Format | Oxfmt 0.81.0, Prettier 3.10.2, Biome 2.6.10 |
| Lint | Oxlint 1.96.0 with oxlint-tsgolint 7.0.2009, Biome 2.6.10, ESLint 10.16.0 with typescript-eslint 8.74.0 |
| Type check | `tsc` from typescript 7.0.2. The Issue fixes it. Oxlint can also report type errors through `typeCheck`, and Vite+ turns that on by default in its scaffolds [S2] |
| Test | Vitest 5.1.2, `node:test` of Node.js 26.13.0 |
| Coverage | `@vitest/coverage-v8` 5.1.2, `@vitest/coverage-istanbul` 5.1.2, the coverage of `node:test` |
| Dead code | Knip 6.52.0, ts-prune 0.10.3 |
| Build | `tsc` with a build configuration, tsdown 0.23.8 through `vp pack` |
| Pre-commit hook | Lefthook 2.3.1, Husky 9.1.7, the hooks of Vite+ |
| PR title check | commitlint 21.3.0 with `@commitlint/config-conventional`, the `amannn/action-semantic-pull-request` action |

The top two shapes are Vite+ and the Oxc tools used directly. Both reach every check below with TypeScript 7.0.2 and no 6 alias. Biome and ESLint are screened by the third spike, and each loses on a measured criterion.

## Comparison

The criteria come from the Issue and from the Epic: one tool per duty, the official compiler as an independent gate, TypeScript 7 without a workaround, type-aware lint, and a gate that a fixture can prove by a non-zero exit.

### Shapes

| Criterion | Vite+ | Oxc tools directly | Biome | ESLint with Prettier |
|---|---|---|---|---|
| Runs on TypeScript 7.0.2 with no 6 alias | Yes. The spike passes | Yes. The spike passes | Yes. The default rules run beside `tsc` 7.0.2 | No. typescript-eslint 8.74.0 declares the peer range `>=4.8.4 <6.1.0` [S18]. The spike shows ESLint cannot run the type-aware rules on 7.0.2 alone, and runs them with `typescript` aliased to `@typescript/typescript6` |
| Reports a floating promise that `tsc` accepts | Yes, through `typescript/no-floating-promises` | Yes, through the same rule | Only when the nursery rule `noFloatingPromises` is switched on. Biome calls the group experimental, and the rule defaults to information severity [S9] | Yes, with the alias |
| Official compiler stays the only type reporter | Yes, when `lint.options.typeCheck` stays off. The tsrs type check is a second reporter otherwise [S2] | Yes, when `typeCheck` stays off [S6] | Yes | Yes |
| Packages after `pnpm install` in the spike | 179 | 150 | Not measured | Not measured |
| Tests import from | `vite-plus/test` [S3] | `vitest` | `vitest` | `vitest` |
| Where its tools are configured | The `lint`, `fmt`, `test`, `pack`, and `staged` blocks of `vite.config.ts` [S1] | One file per tool | `biome.json` | One file per tool |
| Pins | One `vite-plus` version sets vite, rolldown, vitest, oxfmt, oxlint, tsrs, and tsdown together | One exact pin per tool, and the `oxlint` peer range ties `oxlint-tsgolint` to `>=7.0.2008` [S18] | One | Several, plus the alias pair |
| Type-aware backend | tsrs 7.1.0-beta [S6], printed by `vp --version` | tsgolint 7.0.2009 [S18] | Biome's own inference, behind the nursery group [S9] | The compiler API of TypeScript 6 |
| Build through the shape | `vp pack` runs tsdown [S4]. With TypeScript 7.0.2 it warns that the declaration generator is deprecated | `tsc` | `tsc` | `tsc` |
| Duties the shape leaves to other tools | Type check, coverage provider, dead code, PR title check | Every duty has its own tool | Format and lint are one tool, and the rest are separate | Same as the second shape |

### Duties

| Duty | Chosen | Why it beats the others |
|---|---|---|
| Format | Oxfmt | On the ts, yml, md, and `tsconfig.json` files of the spike, Oxfmt and Prettier produce identical output. On `package.json` they differ: Oxfmt sorts the keys by default and Prettier keeps their order, and with `sortPackageJson` off Oxfmt matches Prettier [S22]. Oxfmt claims about 99% agreement with Prettier on its conformance suite and builds in import sorting and `package.json` field sorting [S8]. Biome is a second formatter next to a linter that Oxlint already provides |
| Lint | Oxlint with oxlint-tsgolint | It is the only candidate with stable type-aware rules and no alias. Oxlint supports 60 of the 62 type-aware rules of typescript-eslint [S6]. Biome gates its floating-promise rule behind the nursery group [S9]. ESLint needs the alias because of the peer range |
| Type check | `tsc` | Fixed by the Issue and by [T2] |
| Test | Vitest | It runs TypeScript directly, gates coverage, and checks types with `vitest run --typecheck`, which the spike shows Vitest printing as experimental. The `node:test` runner is stable, and its coverage is Stability 1, experimental [S11] |
| Coverage | `@vitest/coverage-v8` | The V8 provider is the default of Vitest [S10] and gates thresholds in the spike. The `node:test` coverage is experimental [S11] |
| Dead code | Knip | It finds unused files, exports, and dependencies [S12], and the spike gates all three. ts-prune has had no release since 2022-05-22 [S18] |
| Build | `tsc` | [T2] already spikes it with the chosen settings, and it needs no extra package. tsdown needs the `typescript` package for declaration files [S17], and on TypeScript 7.0.2 its declaration generator warns of its deprecation in the spike |
| Pre-commit hook | Lefthook | Installing writes no hook once pnpm denies its install script, so the hook stays opt-in. It passes staged files to a command. Husky installs through a `prepare` script [S16], which runs on every install. The hooks of Vite+ [S5] belong to the shape not chosen |
| PR title check | commitlint | It reads a title from standard input [S14], so a gate test runs it locally with a fixture. The action runs only on GitHub and needs a pinned version and a token with `pull-requests: read` [S15] |

Findings that drive the decision:

- Vite+ covers five duties: format, lint, test, build, and hooks. The other four stay with separate tools in both shapes, so the shape does not reduce the number of tools below the number of duties.
- The one thing Vite+ buys is one pin and one configuration file. The cost is that every test imports from `vite-plus/test` [S3], that its `test` and `build` commands are built in and run instead of a script of the same name [S3], and that its type-aware backend and its declaration path are the two parts the spike shows as beta and deprecated.
- Oxlint documents type-aware linting as outside its semantic versioning, so an upgrade can change type-aware results [S7]. The separate shape pins `oxlint` and `oxlint-tsgolint` exactly, and a reviewed change moves them.
- Oxfmt is below 1.0 and releases weekly, with 0.81.0 on 2026-11-30 [S18]. Its output can change on any upgrade, and the exact pin makes that a reviewed change.
- `tsc` 7.0.2 and Oxlint's `--type-aware` run side by side. Neither needs the compiler API, so [T2]'s alias stays unneeded.
- A decorator passes `tsc` and fails `node --check` under Node.js type stripping, as [T2] requires a gate to catch. The spike shows both.
- pnpm 12 fails an install that reaches a dependency with an unreviewed install script [S13]. Lefthook declares a `postinstall` script [S18], so the template must rule on it.

## Spike

The scripts run in temporary directories outside the repository, and no spike code is committed. Each script exits 0 when every check holds. A negative check passes only when the tool rejects the fixture with a non-zero exit and the expected text. Every script sets `minimumReleaseAge` to 0 in its own `pnpm-workspace.yaml`, so a version published within the last day installs. `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_SYSTEM` point to `/dev/null`, so no personal Git setting changes a result.

### Separate tools, the Oxc tools used directly

```bash
set -euo pipefail
# Needs pnpm, git, and Node.js 26.13.0 or later on PATH, and network access to the npm registry.

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
ROOT=$(mktemp -d)
cd "$ROOT"
git init -q
git config user.email spike@example.com
git config user.name spike
printf 'node_modules\ndist\ncoverage\n' > .gitignore

# 1. The sample project: one tool per duty, every version pinned exactly, the compiler from t1-typescript.md.
cat > package.json <<'JSON'
{
  "name": "spike-separate",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "scripts": {
    "format": "oxfmt --check",
    "lint": "oxlint",
    "typecheck": "tsc -p tsconfig.json",
    "test": "vitest run",
    "coverage": "vitest run --coverage --coverage.include=src/**/*.ts --coverage.thresholds.lines=100 --coverage.thresholds.functions=100 --coverage.thresholds.branches=100 --coverage.thresholds.statements=100",
    "dead-code": "knip",
    "build": "tsc -p tsconfig.build.json",
    "hooks:install": "lefthook install",
    "pr-title": "commitlint"
  },
  "devDependencies": {
    "@commitlint/cli": "21.3.0",
    "@commitlint/config-conventional": "21.3.0",
    "@types/node": "26.6.11",
    "@vitest/coverage-v8": "5.1.2",
    "knip": "6.52.0",
    "lefthook": "2.3.1",
    "oxfmt": "0.81.0",
    "oxlint": "1.96.0",
    "oxlint-tsgolint": "7.0.2009",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
JSON
# Spike only: skip the release-age wait for fresh versions. Deny the lefthook install script, so that installing never writes a hook.
cat > pnpm-workspace.yaml <<'YAML'
minimumReleaseAge: 0
allowBuilds:
  lefthook: false
YAML
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "es2025", "lib": ["es2025"], "module": "nodenext", "types": ["node"],
    "rewriteRelativeImportExtensions": true, "erasableSyntaxOnly": true, "verbatimModuleSyntax": true,
    "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true, "noImplicitReturns": true, "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true, "noUnusedLocals": false, "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false, "skipLibCheck": false, "noEmit": true
  },
  "include": ["src"]
}
JSON
cat > tsconfig.build.json <<'JSON'
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noEmit": false, "rootDir": "./src", "outDir": "./dist", "declaration": true },
  "exclude": ["src/**/*.test.ts"]
}
JSON
echo '{ "options": { "typeAware": true }, "rules": { "typescript/no-floating-promises": "error", "eslint/no-unused-vars": "error" } }' > .oxlintrc.json
echo '{ "entry": ["src/index.ts"], "project": ["src/**/*.ts"] }' > knip.json
echo 'export default { extends: ["@commitlint/config-conventional"] };' > commitlint.config.js
cat > lefthook.yml <<'YAML'
pre-commit:
  commands:
    format:
      glob: "*.{ts,json,md,yml}"
      run: pnpm exec oxfmt --check {staged_files}
YAML
mkdir src
cat > src/greet.ts <<'TS'
export type Greeting = { readonly text: string; readonly name?: string };
export function greet(name: string): Greeting {
  return { text: `Hello, ${name}` };
}
TS
cat > src/index.ts <<'TS'
import { greet, type Greeting } from "./greet.ts";
export { greet };
export type { Greeting };
TS
cat > src/greet.test.ts <<'TS'
import { expect, test } from "vitest";
import { greet } from "./greet.ts";

test("greet puts the name in the text", () => {
  expect(greet("Ada").text).toBe("Hello, Ada");
});
TS

pnpm install
test -z "$(git config core.hooksPath)"
test ! -e .git/hooks/pre-commit # installing wrote no hook
pnpm exec oxfmt . # the sample is written once and formatted by the tool under test
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
git add -A
git commit -qm "chore: add the sample" # no hook is installed yet

fails() { # name, expected text in the output, command...
  local name=$1 expect=$2
  shift 2
  if OUT=$("$@" 2>&1); then echo "$name: accepted its violation"; exit 1; fi
  case "$OUT" in *"$expect"*) echo "rejected $name" ;; *) echo "$name: wrong error: $OUT"; exit 1 ;; esac
}

# 2. Every gate passes on the clean sample.
for gate in format lint typecheck test coverage dead-code build; do
  pnpm run -s "$gate" > /dev/null 2>&1 || { echo "$gate failed on the clean sample"; pnpm run -s "$gate"; exit 1; }
  echo "passed $gate"
done

# 3. Every gate rejects its own class of defect, and the others stay quiet about it.
printf 'export const   misformatted=1\n' > src/fmt.ts
fails "format" "Format issues" pnpm run -s format
pnpm run -s typecheck > /dev/null
rm src/fmt.ts

printf 'export const wrongType: string = 1;\n' > src/types.ts
fails "type check" "TS2322" pnpm run -s typecheck
pnpm run -s lint > /dev/null # the linter reports no type error, so no second reporter exists
rm src/types.ts

printf 'export async function f(): Promise<number> { return 1; }\nexport function g(): void { f(); }\n' > src/floating.ts
pnpm run -s typecheck > /dev/null # the compiler accepts it
fails "type-aware lint" "no-floating-promises" pnpm run -s lint
rm src/floating.ts

printf 'export function f(unusedParameter: number): number {\n  const unusedLocal = 1;\n  return 0;\n}\n' > src/unused.ts
pnpm run -s typecheck > /dev/null # the compiler accepts it, because t1-typescript.md turns noUnusedLocals and noUnusedParameters off
echo '{}' > default.oxlintrc.json
pnpm exec oxlint -c default.oxlintrc.json src/unused.ts > /dev/null # by default the rule only warns, and a warning exits 0
rm default.oxlintrc.json
fails "unused local" "unusedLocal" pnpm run -s lint
fails "unused parameter" "unusedParameter" pnpm run -s lint
rm src/unused.ts

cat > src/failing.test.ts <<'TS'
import { expect, test } from "vitest";
test("fails", () => { expect(1).toBe(2); });
TS
fails "test" "failed" pnpm run -s test
rm src/failing.test.ts

printf 'export function untested(): number { return 1; }\n' > src/untested.ts
printf 'import { untested } from "./untested.ts";\nexport const u = untested;\n' >> src/index.ts
fails "coverage threshold" "does not meet global threshold" pnpm run -s coverage
git checkout -q src/index.ts
rm src/untested.ts

printf 'export const unusedExport = 1;\n' > src/dead.ts
fails "dead code" "src/dead.ts" pnpm run -s dead-code
rm src/dead.ts

# 4. The build output runs on Node.js, and the source runs through type stripping.
test "$(node -e 'import("./dist/index.js").then((m) => console.log(m.greet("x").text))')" = "Hello, x"
test "$(node -e 'import("./src/index.ts").then((m) => console.log(m.greet("x").text))')" = "Hello, x"
test -f dist/index.d.ts

# 5. A decorator passes the compiler, and Node.js type stripping rejects the file.
printf 'function d(_t: unknown, _c: ClassDecoratorContext) {}\n@d export class C {}\n' > src/dec.ts
pnpm run -s typecheck > /dev/null
fails "decorator through node --check" "SyntaxError" node --check src/dec.ts
node --check src/greet.ts
rm src/dec.ts

# 6. PR title check: Conventional Commits titles pass, others fail.
echo "feat(core): add a greeting" | pnpm run -s pr-title > /dev/null
echo "fix: handle an empty name" | pnpm run -s pr-title > /dev/null
fails "title without a type" "type may not be empty" sh -c 'echo "Add a greeting" | pnpm run -s pr-title'
fails "title with an unknown type" "type must be one of" sh -c 'echo "wip: add a greeting" | pnpm run -s pr-title'

# 7. The pre-commit hook is opt-in: a misformatted commit passes before the explicit install and fails after it.
printf 'export const   late=1\n' > src/late.ts
git add src/late.ts
git commit -qm "chore: commit before the hook exists"
git reset -q --soft HEAD~1
pnpm run -s hooks:install > /dev/null
test -e .git/hooks/pre-commit
if OUT=$(pnpm exec git commit -qm "chore: commit through the hook" 2>&1); then echo "the hook accepted a misformatted file"; exit 1; fi
case "$OUT" in *"Format issues"*) echo "the hook rejected the misformatted file" ;; *) echo "wrong hook error: $OUT"; exit 1 ;; esac
pnpm exec oxfmt src/late.ts
git add src/late.ts
pnpm exec git commit -qm "chore: commit through the hook"
echo "the hook accepted the formatted file"

# 8. Type-level tests run through the same compiler.
cat > src/greet.test-d.ts <<'TS'
import { expectTypeOf, test } from "vitest";
import { greet } from "./greet.ts";
test("greet returns a Greeting", () => { expectTypeOf(greet).returns.toHaveProperty("text"); });
TS
OUT=$(pnpm exec vitest run --typecheck 2>&1)
case "$OUT" in *"experimental feature"*) echo "type-level tests ran, and Vitest calls the mode experimental" ;; *) echo "expected the experimental notice: $OUT"; exit 1 ;; esac
rm src/greet.test-d.ts

echo "installed packages: $(ls node_modules/.pnpm | wc -l | tr -d ' ')"
echo "all checks passed"
```

### Integrated, Vite+

```bash
set -euo pipefail
# Needs pnpm, git, and Node.js 26.13.0 or later on PATH, and network access to the npm registry.

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
ROOT=$(mktemp -d)
cd "$ROOT"
git init -q
git config user.email spike@example.com
git config user.name spike
printf 'node_modules\ndist\ncoverage\n' > .gitignore

# 1. The sample project: the integrated toolchain, with the compiler from t1-typescript.md kept as its own gate.
cat > package.json <<'JSON'
{
  "name": "spike-viteplus",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "scripts": {
    "format": "vp fmt --check",
    "lint": "vp lint",
    "typecheck": "tsc -p tsconfig.json",
    "test": "vp test run",
    "coverage": "vp test run --coverage",
    "dead-code": "knip",
    "build": "vp pack",
    "pr-title": "commitlint"
  },
  "devDependencies": {
    "@commitlint/cli": "21.3.0",
    "@commitlint/config-conventional": "21.3.0",
    "@types/node": "26.6.11",
    "@vitest/coverage-v8": "5.1.2",
    "knip": "6.52.0",
    "typescript": "7.0.2",
    "vite-plus": "1.9.0"
  }
}
JSON
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml # Spike only: skip the release-age wait for fresh versions.
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "es2025", "lib": ["es2025"], "module": "nodenext", "types": ["node"],
    "rewriteRelativeImportExtensions": true, "erasableSyntaxOnly": true, "verbatimModuleSyntax": true,
    "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true, "noImplicitReturns": true, "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true, "noUnusedLocals": false, "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false, "skipLibCheck": false, "noEmit": true
  },
  "include": ["src"]
}
JSON
cat > vite.config.ts <<'TS'
import { defineConfig } from "vite-plus";

export default defineConfig({
  // typeCheck stays off: the official compiler is the only type reporter.
  lint: { options: { typeAware: true, typeCheck: false }, rules: { "typescript/no-floating-promises": "error" } },
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      include: ["src/**/*.ts"],
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
  pack: { entry: ["src/index.ts"], dts: true, format: ["esm"] },
  staged: { "*.{ts,json}": "vp fmt --check" },
});
TS
echo '{ "entry": ["src/index.ts"], "project": ["src/**/*.ts"] }' > knip.json
echo 'export default { extends: ["@commitlint/config-conventional"] };' > commitlint.config.js
mkdir src .vite-hooks
printf 'vp staged\n' > .vite-hooks/pre-commit
cat > src/greet.ts <<'TS'
export type Greeting = { readonly text: string; readonly name?: string };
export function greet(name: string): Greeting {
  return { text: `Hello, ${name}` };
}
TS
cat > src/index.ts <<'TS'
import { greet, type Greeting } from "./greet.ts";
export { greet };
export type { Greeting };
TS
cat > src/greet.test.ts <<'TS'
import { expect, test } from "vite-plus/test";
import { greet } from "./greet.ts";

test("greet puts the name in the text", () => {
  expect(greet("Ada").text).toBe("Hello, Ada");
});
TS

pnpm install
test -z "$(git config core.hooksPath)" # installing wrote no hook
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
pnpm exec vp --version | tee vp-version.txt
grep -Eq "oxlint +v1.96.0" vp-version.txt
grep -Eq "oxfmt +v0.81.0" vp-version.txt
grep -Eq "vitest +v5.1.2" vp-version.txt
grep -Eq "tsdown +v0.23.8" vp-version.txt
grep -Eq "tsrs +v7.1.0-beta" vp-version.txt
pnpm exec vp fmt . > /dev/null # the sample is written once and formatted by the tool under test
git add -A
git commit -qm "chore: add the sample" # no hook is enabled yet

fails() { # name, expected text in the output, command...
  local name=$1 expect=$2
  shift 2
  if OUT=$("$@" 2>&1); then echo "$name: accepted its violation"; exit 1; fi
  case "$OUT" in *"$expect"*) echo "rejected $name" ;; *) echo "$name: wrong error: $OUT"; exit 1 ;; esac
}

# 2. Every gate passes on the clean sample, and so does the combined command with the compiler left to tsc.
for gate in format lint typecheck test coverage dead-code build; do
  pnpm run -s "$gate" > /dev/null 2>&1 || { echo "$gate failed on the clean sample"; pnpm run -s "$gate"; exit 1; }
  echo "passed $gate"
done
pnpm exec vp check > /dev/null

# 3. Every gate rejects its own class of defect, and the others stay quiet about it.
printf 'export const   misformatted=1\n' > src/fmt.ts
fails "format" "Format issues" pnpm run -s format
fails "vp check on a format error" "Formatting issues" pnpm exec vp check
rm src/fmt.ts

printf 'export const wrongType: string = 1;\n' > src/types.ts
fails "type check" "TS2322" pnpm run -s typecheck
pnpm run -s lint > /dev/null # vp lint reports no type error while typeCheck is off
pnpm exec vp check > /dev/null
rm src/types.ts

printf 'export async function f(): Promise<number> { return 1; }\nexport function g(): void { f(); }\n' > src/floating.ts
pnpm run -s typecheck > /dev/null # the compiler accepts it
fails "type-aware lint" "no-floating-promises" pnpm run -s lint
rm src/floating.ts

cat > src/failing.test.ts <<'TS'
import { expect, test } from "vite-plus/test";
test("fails", () => { expect(1).toBe(2); });
TS
fails "test" "failed" pnpm run -s test
rm src/failing.test.ts

printf 'export function untested(): number { return 1; }\n' > src/untested.ts
printf 'import { untested } from "./untested.ts";\nexport const u = untested;\n' >> src/index.ts
fails "coverage threshold" "does not meet global threshold" pnpm run -s coverage
git checkout -q src/index.ts
rm src/untested.ts

printf 'export const unusedExport = 1;\n' > src/dead.ts
fails "dead code" "src/dead.ts" pnpm run -s dead-code
rm src/dead.ts

# 4. The build output runs on Node.js. The declaration generator on TypeScript 7.0 is reported as deprecated.
OUT=$(pnpm run -s build 2>&1)
case "$OUT" in *"generator on TypeScript 7.0 is deprecated"*) echo "vp pack warns about the TypeScript 7.0 declaration generator" ;; *) echo "expected the deprecation warning: $OUT"; exit 1 ;; esac
test "$(node -e 'import("./dist/index.mjs").then((m) => console.log(m.greet("x").text))')" = "Hello, x"
test -f dist/index.d.mts

# 5. A decorator passes the compiler, and Node.js type stripping rejects the file.
printf 'function d(_t: unknown, _c: ClassDecoratorContext) {}\n@d export class C {}\n' > src/dec.ts
pnpm run -s typecheck > /dev/null
fails "decorator through node --check" "SyntaxError" node --check src/dec.ts
rm src/dec.ts

# 6. PR title check: Conventional Commits titles pass, others fail.
echo "feat(core): add a greeting" | pnpm run -s pr-title > /dev/null
fails "title without a type" "type may not be empty" sh -c 'echo "Add a greeting" | pnpm run -s pr-title'
fails "title with an unknown type" "type must be one of" sh -c 'echo "wip: add a greeting" | pnpm run -s pr-title'

# 7. The pre-commit hook is opt-in: a misformatted commit passes before the explicit enable and fails after it.
printf 'export const   late=1\n' > src/late.ts
git add src/late.ts
git commit -qm "chore: commit before the hook exists"
git reset -q --soft HEAD~1
pnpm exec vp hooks enable > /dev/null
test "$(git config core.hooksPath)" = ".vite-hooks/_"
if OUT=$(pnpm exec git commit -qm "chore: commit through the hook" 2>&1); then echo "the hook accepted a misformatted file"; exit 1; fi
case "$OUT" in *"Format issues"*) echo "the hook rejected the misformatted file" ;; *) echo "wrong hook error: $OUT"; exit 1 ;; esac
pnpm exec vp fmt src/late.ts > /dev/null
git add src/late.ts
pnpm exec git commit -qm "chore: commit through the hook"
echo "the hook accepted the formatted file"

echo "installed packages: $(ls node_modules/.pnpm | wc -l | tr -d ' ')"
echo "all checks passed"
```

### Screening of the other shapes

```bash
set -euo pipefail
# Needs pnpm and Node.js 26.13.0 or later on PATH, and network access to the npm registry.

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
ROOT=$(mktemp -d)
cd "$ROOT"
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml # Spike only: skip the release-age wait for fresh versions.

fails() { # name, expected text in the output, command...
  local name=$1 expect=$2
  shift 2
  if OUT=$("$@" 2>&1); then echo "$name: accepted its violation"; exit 1; fi
  case "$OUT" in *"$expect"*) echo "rejected $name" ;; *) echo "$name: wrong error: $OUT"; exit 1 ;; esac
}

# The sample from t1-typescript.md and the strict configuration, plus a floating promise that the compiler accepts.
sample() { # directory
  mkdir -p "$1/src"
  cat > "$1/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "es2025", "lib": ["es2025"], "module": "nodenext", "types": ["node"],
    "rewriteRelativeImportExtensions": true, "erasableSyntaxOnly": true, "verbatimModuleSyntax": true,
    "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true, "noImplicitReturns": true, "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true, "noUnusedLocals": false, "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false, "skipLibCheck": false, "noEmit": true
  },
  "include": ["src"]
}
JSON
  printf 'export async function f(): Promise<number> {\n  return 1;\n}\nexport function g(): void {\n  f();\n}\n' > "$1/src/floating.ts"
}

# 1. Formatter: Oxfmt and Prettier on the file types the template holds, package.json among them.
mkdir fmt
cd fmt
cat > package.json <<'JSON'
{ "name": "fmt", "version": "0.0.0", "private": true, "devDependencies": { "oxfmt": "0.81.0", "prettier": "3.10.2" } }
JSON
pnpm install
mkdir -p in/.github/workflows in/src
cat > in/src/a.ts <<'TS'
import {b,type C} from "./b.ts"
export const x={a:1,b:[1,2,3],c:"str"}
export function f(a:number,b:string):Promise<{ok:boolean}>{ if(a>1){return Promise.resolve({ok:true})}
 return Promise.resolve({ok:false}) }
export type T = {readonly a:string;b?:number}
TS
cat > in/.github/workflows/ci.yml <<'YAML'
name:   CI
on:
  pull_request:
  push: {branches: [main]}
jobs:
    check:
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@v6
        - run: |
            echo   hi
YAML
printf '# Title\n\n*  item one\n*  item two\n\n| a | b |\n|--|--|\n| 1 | 2222 |\n' > in/README.md
printf '{"a":1,"b":[1,2,3],\n"c":{"d":null}}\n' > in/tsconfig.json
cat > in/package.json <<'JSON'
{"version":"0.0.0","name":"sample","private":true,"type":"module",
"scripts":{"test":"vitest run","build":"tsc"},
"devDependencies":{"vitest":"5.1.2","typescript":"7.0.2","@types/node":"26.6.11"}}
JSON
echo '{ "sortPackageJson": false }' > unsorted.json
cp -R in out-oxfmt
cp -R in out-oxfmt-unsorted
cp -R in out-prettier
(cd out-oxfmt && ../node_modules/.bin/oxfmt . > /dev/null)
(cd out-oxfmt-unsorted && ../node_modules/.bin/oxfmt -c ../unsorted.json . > /dev/null)
(cd out-prettier && ../node_modules/.bin/prettier --write . > /dev/null)
! diff -rq in out-oxfmt > /dev/null # both tools rewrote the input
! diff -rq in out-prettier > /dev/null
diff -r -x package.json out-oxfmt out-prettier
echo "Oxfmt and Prettier output is identical on ts, yml, md, and tsconfig.json"
# package.json: with its defaults Oxfmt sorts the keys, and Prettier keeps the order it was given.
test "$(sed -n 2p out-oxfmt/package.json)" = '  "name": "sample",'
test "$(sed -n 2p out-prettier/package.json)" = '  "version": "0.0.0",'
test "$(grep -A1 '"devDependencies"' out-oxfmt/package.json | tail -1)" = '    "@types/node": "26.6.11",'
test "$(grep -A1 '"devDependencies"' out-prettier/package.json | tail -1)" = '    "vitest": "5.1.2",'
echo "Oxfmt sorts the package.json keys, and Prettier keeps their order"
diff out-oxfmt-unsorted/package.json out-prettier/package.json
echo "Oxfmt with sortPackageJson off matches Prettier on package.json"
node_modules/.bin/prettier --check out-oxfmt/package.json > /dev/null
echo "Prettier accepts the package.json that Oxfmt sorted"
cd "$ROOT"

# 2. Linter: ESLint with typescript-eslint, on TypeScript 7 alone and with the 6 alias.
mkdir eslint-ts7 eslint-alias
for d in eslint-ts7 eslint-alias; do
  sample "$d"
  cat > "$d/eslint.config.js" <<'JS'
import tseslint from "typescript-eslint";
export default [
  ...tseslint.configs.recommendedTypeChecked.map((c) => ({ ...c, files: ["src/**/*.ts"] })),
  { files: ["src/**/*.ts"], languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
];
JS
done
cat > eslint-ts7/package.json <<'JSON'
{ "name": "eslint-ts7", "version": "0.0.0", "private": true, "type": "module",
  "devDependencies": { "@types/node": "26.6.11", "eslint": "10.16.0", "typescript": "7.0.2", "typescript-eslint": "8.74.0" } }
JSON
cat > eslint-alias/package.json <<'JSON'
{ "name": "eslint-alias", "version": "0.0.0", "private": true, "type": "module",
  "devDependencies": { "@typescript/native": "npm:typescript@7.0.2", "@types/node": "26.6.11", "eslint": "10.16.0", "typescript": "npm:@typescript/typescript6@6.0.2", "typescript-eslint": "8.74.0" } }
JSON
(cd eslint-ts7 && pnpm install > /dev/null)
(cd eslint-alias && pnpm install > /dev/null)
cd eslint-ts7
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
pnpm exec tsc -p tsconfig.json # the compiler accepts the floating promise
if OUT=$(pnpm exec eslint 2>&1); then echo "ESLint ran on TypeScript 7 alone"; exit 1; fi
case "$OUT" in *"typescript-eslint does not support TS 7.0"*) echo "ESLint with typescript-eslint cannot run its type-aware rules on TypeScript 7 alone" ;; *) echo "unexpected ESLint error: $OUT"; exit 1 ;; esac
cd ../eslint-alias
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
test "$(pnpm exec tsc6 --version)" = "Version 6.0.3"
fails "type-aware lint through the 6 alias" "no-floating-promises" pnpm exec eslint
cd "$ROOT"

# 3. Linter: Biome reports the floating promise only when its nursery rule is switched on.
mkdir biome
cd biome
sample .
cat > package.json <<'JSON'
{ "name": "biome", "version": "0.0.0", "private": true, "type": "module", "devDependencies": { "@biomejs/biome": "2.6.10", "@types/node": "26.6.11", "typescript": "7.0.2" } }
JSON
pnpm install > /dev/null
echo '{ "linter": { "enabled": true } }' > biome.json
pnpm exec tsc -p tsconfig.json
pnpm exec biome lint src > /dev/null # the default rules accept the floating promise
echo '{ "linter": { "enabled": true, "rules": { "nursery": { "noFloatingPromises": "error" } } } }' > biome.json
fails "Biome with the nursery rule" "noFloatingPromises" pnpm exec biome lint src
EXPLAIN=$(pnpm exec biome explain noFloatingPromises)
case "$EXPLAIN" in *"Default severity: info"*) ;; *) echo "unexpected default severity: $EXPLAIN"; exit 1 ;; esac
cd "$ROOT"

# 4. Test runner and coverage: node:test runs the source through type stripping and gates coverage, still behind an experimental flag.
mkdir nodetest
cd nodetest
echo '{ "type": "module" }' > package.json
mkdir src
printf 'export function greet(name: string): string {\n  return `Hello, ${name}`;\n}\nexport function unused(): number {\n  return 1;\n}\n' > src/greet.ts
cat > src/greet.test.ts <<'TS'
import assert from "node:assert/strict";
import { test } from "node:test";
import { greet } from "./greet.ts";
test("greet puts the name in the text", () => {
  assert.equal(greet("Ada"), "Hello, Ada");
});
TS
COV="--experimental-test-coverage --test-coverage-include=src/**/*.ts --test-coverage-exclude=src/**/*.test.ts"
node --test src/greet.test.ts > /dev/null
node --test $COV --test-coverage-functions=50 src/greet.test.ts > /dev/null
fails "node:test function coverage" "function coverage" node --test $COV --test-coverage-functions=100 src/greet.test.ts
HELP=$(node --help)
case "$HELP" in *"--experimental-test-coverage"*) ;; *) exit 1 ;; esac

echo "all checks passed"
```

### Node.js API rule through an Oxlint JS plugin

```bash
set -euo pipefail
# Needs pnpm and Node.js 26.13.0 or later on PATH, and network access to the npm registry. Node.js 24.15.0 comes from pnpm.

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
ROOT=$(mktemp -d)
cd "$ROOT"

fails() { # name, expected text in the output, command...
  local name=$1 expect=$2
  shift 2
  if OUT=$("$@" 2>&1); then echo "$name: accepted its violation"; exit 1; fi
  case "$OUT" in *"$expect"*) echo "rejected $name" ;; *) echo "$name: wrong error: $OUT"; exit 1 ;; esac
}
count() { ls node_modules/.pnpm | grep -v '^node_modules$' | wc -l | tr -d ' '; }

# 1. The sample project: the consumer minimum of t1-runtime.md in `engines`, the @types/node of t1-typescript.md, and the rule loaded as an Oxlint JS plugin.
mkdir rule
cd rule
cat > package.json <<'JSON'
{
  "name": "spike-node-builtins",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24.15.0" },
  "scripts": {
    "typecheck": "tsc -p tsconfig.json",
    "lint": "oxlint src"
  },
  "devDependencies": {
    "@types/node": "24.19.4",
    "eslint-plugin-n": "18.6.0",
    "oxlint": "1.96.0",
    "oxlint-tsgolint": "7.0.2009",
    "typescript": "7.0.2"
  }
}
JSON
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml # Spike only: skip the release-age wait for fresh versions.
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "es2025", "lib": ["es2025"], "module": "nodenext", "types": ["node"],
    "strict": true, "skipLibCheck": false, "noEmit": true
  },
  "include": ["src"]
}
JSON
cat > .oxlintrc.json <<'JSON'
{
  "options": { "typeAware": true },
  "jsPlugins": ["eslint-plugin-n"],
  "rules": { "n/no-unsupported-features/node-builtins": "error" }
}
JSON
mkdir src
printf 'import crypto from "node:crypto";\nexport const id: string = crypto.randomUUID();\n' > src/ok.ts

pnpm install
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
test "$(pnpm exec oxlint --version)" = "Version: 1.96.0"

# 2. The clean sample passes both gates.
pnpm run -s typecheck
pnpm run -s lint > /dev/null
echo "passed typecheck and lint on the clean sample"

# 3. An API newer than the consumer minimum passes the compiler, and the rule rejects it.
printf 'import crypto from "node:crypto";\nexport const id: string = crypto.randomUUIDv7();\n' > src/newer.ts
printf 'import { randomUUIDv7 } from "node:crypto";\nexport const id: string = randomUUIDv7();\n' > src/newer-named.ts
pnpm run -s typecheck # @types/node 24.19.4 declares the API, so the pin does not keep it out
fails "a member call of a newer API" "The 'crypto.randomUUIDv7' is still an experimental feature and is not supported until Node.js 26.1.0 (backported: ^24.16.0). The configured version range is '>=24.15.0'." pnpm run -s lint
fails "a named import of a newer API" "src/newer-named.ts" pnpm run -s lint
rm src/newer-named.ts

# 4. The rule takes its range from `engines`, and falls back to the oldest range without it.
sed -i.bak 's/">=24.15.0"/">=26.1.0"/' package.json
pnpm run -s lint > /dev/null
echo "the same call passes with engines >=26.1.0"
mv package.json.bak package.json
sed -i.bak '/"engines"/d' package.json
fails "the newer API without engines" "The configured version range is '>=16.0.0'" pnpm run -s lint
mv package.json.bak package.json

# 5. The cost with the default install: the required eslint peer of the plugin is installed too, and nothing runs it.
PEERS=$(ls node_modules/.pnpm | grep '^eslint@' || true)
test "$PEERS" = "eslint@10.16.0"
echo "installed packages with the default settings: $(count)"

# 6. Switching off auto-installed peers removes it, and the rule still works.
printf 'minimumReleaseAge: 0\nautoInstallPeers: false\n' > pnpm-workspace.yaml
rm -rf node_modules pnpm-lock.yaml
pnpm install > /dev/null
test ! -e node_modules/.pnpm/eslint@10.16.0
echo "installed packages with autoInstallPeers off: $(count)"
fails "the newer API without the eslint peer" "crypto.randomUUIDv7" pnpm run -s lint
cd "$ROOT"

# 7. The same switch breaks Vitest, whose vite peer is installed the same way.
for mode in on off; do
  mkdir "vitest-$mode"
  cd "vitest-$mode"
  cat > package.json <<'JSON'
{
  "name": "spike-vitest-peer", "version": "0.0.0", "private": true, "type": "module",
  "devDependencies": { "@types/node": "24.19.4", "typescript": "7.0.2", "vitest": "5.1.2" }
}
JSON
  cp ../rule/tsconfig.json .
  mkdir src
  printf 'import { expect, test } from "vitest";\ntest("one", () => { expect(1).toBe(1); });\n' > src/one.test.ts
  printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
  if test "$mode" = off; then printf 'autoInstallPeers: false\n' >> pnpm-workspace.yaml; fi
  pnpm install > /dev/null
  if test "$mode" = on; then
    pnpm exec tsc -p tsconfig.json
    echo "Vitest type-checks with auto-installed peers"
  else
    fails "Vitest without auto-installed peers" "vite/module-runner" pnpm exec tsc -p tsconfig.json
  fi
  cd "$ROOT"
done

# 8. The alternative: a run on the consumer minimum reports the same call as a failure, when a test executes it.
mkdir minimum
cd minimum
cat > package.json <<'JSON'
{
  "name": "spike-minimum", "version": "0.0.0", "private": true, "type": "module",
  "devEngines": { "runtime": { "name": "node", "version": "24.15.0", "onFail": "download" } }
}
JSON
printf 'minimumReleaseAge: 0\n' > pnpm-workspace.yaml
cp ../rule/src/newer.ts .
pnpm install > /dev/null
test "$(pnpm exec node --version)" = "v24.15.0"
fails "the newer API on Node.js 24.15.0" "crypto.randomUUIDv7 is not a function" pnpm exec node newer.ts

echo "all checks passed"
```

### Results

All three scripts exited 0 on 2026-12-06, and again on 2026-12-07 after the unused-name check was added to the first, on macOS arm64 with Node.js 26.13.0, the consumer minimum from [T1], and pnpm 12.17.0 from `PATH`. The screening script, with its `package.json` fixture added, exited 0 again on 2026-12-07 on the same setup.

| Observation | Separate tools | Vite+ |
|---|---|---|
| Every gate passes on the clean sample with `typescript` 7.0.2 and no alias | Passed | Passed |
| Format rejects a misformatted file | Passed | Passed |
| `tsc` rejects a type error while the linter stays quiet about it | Passed | Passed, with `typeCheck` off |
| Type-aware lint rejects a floating promise that `tsc` accepts | Passed | Passed |
| Lint rejects an unused local and an unused parameter that `tsc` accepts | Passed, with `eslint/no-unused-vars` set to `error` | Not run |
| A failing test is rejected | Passed | Passed |
| A coverage threshold rejects an untested function | Passed | Passed |
| Dead code rejects an unused file | Passed | Passed |
| Build output runs on Node.js | `tsc` output runs, and the source runs through type stripping | `vp pack` output runs, and prints a deprecation warning for the declaration generator on TypeScript 7.0 |
| A decorator passes `tsc` and fails `node --check` | Passed | Passed |
| A Conventional Commits title passes and two others fail | Passed | Passed |
| Installing writes no hook, and one explicit command enables it | `lefthook install`, with the install script denied | `vp hooks enable` |
| A misformatted commit passes before the hook and fails after it | Passed | Passed |
| Type-level tests run through `tsc` 7.0.2 | Passed, and Vitest prints that the mode is experimental | Not run |
| Installed packages | 150 | 179 |

The screening script:

| Observation | Result |
|---|---|
| Oxfmt and Prettier format the template's ts, yml, md, and `tsconfig.json` files | Identical output |
| Oxfmt and Prettier format a `package.json` with their defaults | Different output. Oxfmt moves `name` before `version` and sorts `devDependencies`, and Prettier keeps the order it was given |
| Oxfmt with `sortPackageJson` off formats the same `package.json` | Identical to Prettier |
| Prettier checks the `package.json` that Oxfmt sorted | Accepts it unchanged |
| ESLint with typescript-eslint on TypeScript 7.0.2 alone | Cannot run the type-aware rules |
| The same with `typescript` aliased to `@typescript/typescript6` | Reports the floating promise, and `tsc` still prints 7.0.2 |
| Biome with its default rules | Accepts the floating promise |
| Biome with the nursery rule `noFloatingPromises` | Rejects it. The rule has been available since 2.0.0 and defaults to information severity [S9] |
| `node:test` with a function coverage threshold | Rejects an uncovered function, behind `--experimental-test-coverage` |

The Node.js API rule script exited 0 on 2026-12-11 on macOS arm64 with Node.js 26.13.0 and pnpm 12.17.0 from `PATH`, and Node.js 24.15.0 from the pnpm runtime download:

| Observation | Result |
|---|---|
| `tsc` 7.0.2 with `@types/node` 24.19.4 on a call to `crypto.randomUUIDv7` | Accepts it |
| `n/no-unsupported-features/node-builtins` loaded through `jsPlugins`, with `engines` set to `>=24.15.0` | Rejects the member call and the named import, with the text `not supported until Node.js 26.1.0 (backported: ^24.16.0)` |
| The same rule with `engines` raised to `>=26.1.0` | Accepts the call. The rule reads its range from `engines` |
| The same rule with `engines` removed | Rejects the call against the range `>=16.0.0`, so a missing field makes the rule stricter and not silent |
| Oxlint with `typeAware` on and the plugin loaded | Runs clean on a sample that uses only APIs of the minimum |
| Installing with the default settings | Installs `eslint` 10.16.0, which the plugin requires as a peer, and 74 more packages. The sample goes from 26 to 100 packages |
| Installing with `autoInstallPeers` off | Installs no `eslint`, and the rule still rejects the call |
| `tsc` on a Vitest test file with `autoInstallPeers` off | Fails with `Cannot find module 'vite/module-runner'`. It passes with the default |
| A script that calls `crypto.randomUUIDv7`, run on Node.js 24.15.0 | Fails with `crypto.randomUUIDv7 is not a function` |

Not verified:

- Windows and Linux, because the spikes ran on macOS only.
- The pinned pnpm 12.26.0 from [T1]. The spikes ran pnpm 12.17.0 from `PATH`.
- Any GitHub Actions workflow. The PR title check runs here as a command on a title from standard input, and the workflow that feeds it the title belongs to the Issue that adds the check. The `amannn/action-semantic-pull-request` action was compared from its documentation and not run.
- Husky, ts-prune, tsdown on its own, istanbul coverage, and Biome as a formatter. They were compared from documentation or registry data.
- Run time. The sample holds three files, so no timing means anything, and none was measured.
- A `commitlint.config.ts`, a `vitest.config.ts`, and a `knip.ts`. The spikes use JSON and JavaScript configuration files, and the CLI flags of Vitest for thresholds.
- Oxlint with the tsrs backend on its own. Installing `tsrs` beside Oxlint switches the backend, which the spike does not do [S6].
- Oxfmt and Prettier on larger inputs, and with a print width other than the 100 of Oxfmt. The Prettier default is 80 [S19], and the sample lines are shorter.
- The Node.js API rule script on Linux and Windows, and on the pinned pnpm 12.26.0 from [T1].
- The rule inside the full separate-tools sample. It ran beside `tsc` and `oxlint-tsgolint` only, and not beside Vitest, Knip, or Oxfmt.
- A narrower way to keep `eslint` out than `autoInstallPeers`. One attempt with `packageExtensions` that marks the peer optional still installed it, and that attempt is not in the script.

## Decision

| Duty | Tool | Entry in `package.json` |
|---|---|---|
| Format | Oxfmt | `oxfmt` |
| Lint | Oxlint, with type-aware rules from oxlint-tsgolint | `oxlint` and `oxlint-tsgolint` |
| Type check | The official compiler, `tsc` | `typescript` |
| Test | Vitest | `vitest` |
| Coverage | The V8 provider of Vitest | `@vitest/coverage-v8` |
| Dead code | Knip | `knip` |
| Build | The official compiler, `tsc`, with `tsconfig.build.json` | `typescript` |
| Pre-commit hook | Lefthook, installed only by an explicit command | `lefthook` |
| PR title check | commitlint with the Conventional Commits configuration | `@commitlint/cli` and `@commitlint/config-conventional` |

The shape is separate tools. Vite+ is not adopted.

Pinned values at the time of this decision:

| Package | Version | Basis |
|---|---|---|
| `oxfmt` | `0.81.0` | The `latest` tag on npm [S18] |
| `oxlint` | `1.96.0` | The `latest` tag on npm [S18] |
| `oxlint-tsgolint` | `7.0.2009` | The `latest` tag on npm, and inside the `>=7.0.2008` peer range of `oxlint` [S18] |
| `vitest` | `5.1.2` | The `latest` tag on npm [S18] |
| `@vitest/coverage-v8` | `5.1.2` | The same version as `vitest`, which its peer range requires [S18] |
| `knip` | `6.52.0` | The `latest` tag on npm [S18] |
| `lefthook` | `2.3.1` | The `latest` tag on npm [S18] |
| `@commitlint/cli` | `21.3.0` | The `latest` tag on npm [S18] |
| `@commitlint/config-conventional` | `21.3.0` | The same version as `@commitlint/cli` |
| `typescript`, `@types/node` | `7.0.2`, `26.6.11` | [T2] |

These values are a snapshot and this record is not updated when they move. `package.json` and the lockfile hold the current ones. The rule is the decision: each tool pinned exactly per [T1], and moved by a reviewed change. `vitest` and `@vitest/coverage-v8` move together, and so do `oxlint` and `oxlint-tsgolint`.

Why this one:

- It is the only shape that passes every check of the Issue with the compiler of [T2] and no alias, and has non-experimental type-aware lint rules. Biome and ESLint each fail one of those, as the screening shows.
- Vite+ covers five of the nine duties, and the spike passes in both shapes. Its remaining gain is one pin and one configuration file. Its costs are the `vite-plus/test` import in every test, the tsrs beta backend, and a build path that warns on TypeScript 7.0.
- Each duty has one tool and no tool reports another's defect: `tsc` is the only type reporter, Oxlint reports no type error, Oxfmt is the only formatter, and no test runner other than Vitest exists.

Constraints that keep one tool per duty:

- `oxlint` runs with `options.typeAware` set to true and `options.typeCheck` unset. `tsrs` is not installed, so the backend stays oxlint-tsgolint. A type error comes from `tsc` alone.
- `oxlint` sets `eslint/no-unused-vars` to `error`. The rule is on by default [S20], and the spike shows that by default it only warns and exits 0. With `error`, an unused local or parameter fails the lint gate. [T2] turns `noUnusedLocals` and `noUnusedParameters` off, so Oxlint is the only reporter of unused names.
- The decorator gate that [T2] asks for runs `node --check` on every source file. The compiler and the linter accept a decorator, and that command rejects it.
- `pnpm-workspace.yaml` sets `allowBuilds` to false for `lefthook`, so installing writes no hook. A developer runs `lefthook install` to opt in.
- No tool other than the one named for a duty is added for that duty. A second reporter of the same defect needs a new decision record.

Consequences:

- Eight tools are installed and configured separately, and the aggregate check script of the skeleton Issue is the one entry point that runs them in order.
- Oxfmt output can change on an upgrade, because it releases weekly below 1.0. Upgrades go through a reviewed change that reformats the repository.
- Type-aware lint results can change on an upgrade of `oxlint` or `oxlint-tsgolint`, because Oxlint documents the feature as outside semantic versioning [S7].
- With its default options, `eslint/no-unused-vars` skips a parameter that comes before the last used one, and a parameter whose name starts with `_` [S20]. `noUnusedParameters` would report the first of these [S21].

## Node.js APIs newer than the consumer minimum

Oxlint does not load a rule that checks built-in Node.js APIs against `engines`. The only check for such a call is a run on the consumer minimum, which [T1] already requires of the CI Issue.

| Criterion | Load `n/no-unsupported-features/node-builtins` | Leave it out |
|---|---|---|
| Finds a call to an API newer than 24.15.0 | Statically, in any file, run or not. Static APIs only, so a method on an instance such as `Buffer#includes` is not checked [S24] | Only when a test or the smoke run executes the call on 24.15.0. The spike shows it fail with `is not a function` |
| Range it checks against | `engines.node`, read from `package.json`. The spike shows the range follow `engines` | The pinned minimum Node.js of the job |
| Maturity | Oxlint JS plugins are in alpha, and its page lists the plugins that its conformance tests cover. eslint-plugin-n is not among them [S23] | Nothing new |
| Installed packages | 74 more with the default settings, among them `eslint`, which the plugin requires as a peer and never runs | None |
| Setting that removes the extra packages | `autoInstallPeers: false` works for the plugin and breaks the type declarations of Vitest, which needs its `vite` peer installed the same way | Not needed |

Why leave it out:

- The template treats the supply chain as an attack surface. The rule needs 74 more installed packages and an alpha loader to find a defect that a run on the minimum also finds, for every call that a test executes.
- The `@types/node` gap that the TypeScript record states stays open for calls that no test executes. The coverage threshold of the test Issue limits how large that part can grow.
- The loss is bounded. If the rule is added later, it is a configuration change in `.oxlintrc.json` and one pin, and it changes no source file.

Consequences:

- The CI Issue for the minimum-version job owns this check. Its job must run the tests, and not only the build, so that a call to a newer API fails there.
- A call to an API newer than 24.15.0 that no test executes passes every gate. The documentation Issues should state this limit, so that it is not hidden.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| Separate tools instead of Vite+ | The version pairing of `oxlint` and `oxlint-tsgolint` breaks an upgrade twice within six months, or Vite+ moves its type-aware backend to a non-beta release, drops the deprecation of its declaration path on the pinned compiler, and the `vite-plus/test` import is optional | Vite+, through its migration command, with a new spike |
| Oxfmt | An upgrade changes the output on the files of the template in two consecutive releases with no option to keep the old output, or Oxfmt publishes no release for 180 days | Prettier. The spike shows it identical to Oxfmt on the ts, yml, md, and `tsconfig.json` files, and accepting the `package.json` that Oxfmt sorted unchanged. After the move, Prettier keeps the `package.json` keys in the order they are written and no longer sorts them |
| Oxlint with oxlint-tsgolint | Type-aware rules the template needs are missing from Oxlint, or Biome promotes `noFloatingPromises` out of the nursery group and covers the template's rules | Biome, or ESLint with the 6 alias of [T2] |
| Oxlint as the only reporter of unused names | Oxlint drops `eslint/no-unused-vars`, or the rule at `error` stops failing the spike's unused local or parameter | `noUnusedLocals` and `noUnusedParameters` on in [T2], with `eslint/no-unused-vars` off |
| `tsc` as the build | A consumer needs a bundled single file or a CommonJS build, which the artifact decision records | tsdown, once its declaration generator supports the pinned compiler without a deprecation |
| Vitest | A release breaks the `--typecheck` mode or the V8 provider on the pinned compiler, with no fix within 30 days | `node:test`, once its coverage leaves the experimental stage |
| Knip | Knip publishes no release for 180 days, or reports a defect that its maintainers confirm on the pinned compiler with no fix within 30 days | A tool that finds unused files, exports, and dependencies, chosen by a new record |
| Lefthook | pnpm no longer lets a project deny the install script of one dependency, or Lefthook publishes no release for 180 days | Husky, installed through a `prepare` script, which makes the hook install automatic and needs its own decision |
| commitlint | The title rules the template needs cannot be written as a commitlint configuration | The `amannn/action-semantic-pull-request` action, pinned by commit SHA |
| No rule for Node.js built-in APIs | Oxlint JS plugins leave alpha and eslint-plugin-n joins its conformance list, or eslint-plugin-n stops requiring `eslint` as a peer, or an Issue reports a break from an API newer than the minimum that the minimum-version run did not catch | `n/no-unsupported-features/node-builtins` through `jsPlugins` with `engines` as its range, as the Node.js API rule script shows |

## Sources

All sources were accessed on 2026-12-06, except S20, S21, and S22, accessed on 2026-12-07, and S23 and S24, accessed on 2026-12-11.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| T1 | docs/decisions/t1-runtime.md in this repository | not applicable | Runtime, package manager, consumer minimum, and pinning rules |
| T2 | docs/decisions/t1-typescript.md in this repository | not applicable | The compiler, its settings, the 6 alias, and the decorator rule |
| S1 | https://viteplus.dev/guide/ | 2026-12-06 | What Vite+ combines, and where its tools are configured |
| S2 | https://viteplus.dev/guide/check | 2026-12-06 | `vp check`, the tsrs type check, and the scaffold default for `typeCheck` |
| S3 | https://viteplus.dev/guide/test | 2026-12-06 | The `vite-plus/test` import, and built-in commands against scripts |
| S4 | https://viteplus.dev/guide/pack | 2026-12-06 | `vp pack` as tsdown, and the declaration generators |
| S5 | https://viteplus.dev/guide/commit-hooks | 2026-12-06 | `vp hooks`, `vp config`, and `vp staged` |
| S6 | https://oxc.rs/docs/guide/usage/linter/type-aware.html | 2026-12-06 | The tsgolint and tsrs backends, 60 of 62 rules, and `typeCheck` |
| S7 | https://oxc.rs/docs/guide/usage/linter/versioning.html | 2026-12-06 | The semantic versioning policy and its exceptions |
| S8 | https://oxc.rs/docs/guide/usage/formatter.html | 2026-12-06 | Oxfmt compatibility with Prettier, built-in sorting, and the comparison with Vite+ |
| S9 | https://biomejs.dev/linter/rules/no-floating-promises/ | 2026-12-06 | The nursery status and default severity of `noFloatingPromises` |
| S10 | https://vitest.dev/guide/coverage.html | 2026-12-06 | The V8 and istanbul providers, with V8 as the default |
| S11 | https://nodejs.org/docs/latest/api/test.html | 2026-12-06 | The stable test runner and its experimental coverage |
| S12 | https://knip.dev/ | 2026-12-06 | What Knip finds |
| S13 | https://pnpm.io/settings/build | 2026-12-06 | `allowBuilds` and `ERR_PNPM_IGNORED_BUILDS` |
| S14 | https://commitlint.js.org/reference/cli.html | 2026-12-06 | Reading a message from standard input |
| S15 | https://github.com/amannn/action-semantic-pull-request | 2026-12-06 | The PR title action, its permissions, and SHA pinning |
| S16 | https://typicode.github.io/husky/get-started.html | 2026-12-06 | `husky init` and the `prepare` script |
| S17 | https://tsdown.dev/options/dts | 2026-12-06 | The `typescript` package for declaration files |
| S18 | https://registry.npmjs.org/ with the package names named in this record, among them oxfmt, oxlint, oxlint-tsgolint, vite-plus, vitest, knip, lefthook, typescript-eslint, ts-prune | 2026-12-06 | Latest versions, peer ranges, release dates, and the `postinstall` script of lefthook |
| S19 | https://oxc.rs/docs/guide/usage/formatter/unsupported-features.html | 2026-12-06 | The default print width of Oxfmt against Prettier |
| S20 | https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-unused-vars.html | 2026-12-07 | `eslint/no-unused-vars` being on by default, and its default handling of parameters |
| S21 | https://www.typescriptlang.org/tsconfig/noUnusedParameters.html | 2026-12-07 | `noUnusedParameters` reporting every unused parameter except one whose name starts with `_` |
| S22 | https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html | 2026-12-07 | The `sortPackageJson` option of Oxfmt and its default of `true` |
| S23 | https://oxc.rs/docs/guide/usage/linter/js-plugins.html | 2026-12-11 | JS plugins being in alpha, and the plugins that Oxlint runs conformance tests on |
| S24 | https://github.com/eslint-community/eslint-plugin-n/blob/master/docs/rules/no-unsupported-features/node-builtins.md | 2026-12-11 | The rule reading `engines`, and its limit to static APIs |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-06: `typescript@7.0.2`, `typescript@6.0.3`, `@typescript/typescript6@6.0.2`, `@types/node@26.6.11`, `oxfmt@0.81.0`, `oxlint@1.96.0`, `oxlint-tsgolint@7.0.2009`, `vite-plus@1.9.0`, `tsrs@7.1.0-beta.tsrs7`, `vitest@5.1.2`, `@vitest/coverage-v8@5.1.2`, `@vitest/coverage-istanbul@5.1.2`, `knip@6.52.0`, `ts-prune@0.10.3`, `lefthook@2.3.1`, `husky@9.1.7`, `@commitlint/cli@21.3.0`, `@commitlint/config-conventional@21.3.0`, `prettier@3.10.2`, `@biomejs/biome@2.6.10`, `eslint@10.16.0`, `typescript-eslint@8.74.0`, `tsdown@0.23.8`, `pnpm@12.17.0`, `pnpm@12.26.0`, `node@26.13.0`, `node@26.14.0`. Checked the same way on 2026-12-11: `eslint-plugin-n@18.6.0`, `@types/node@24.19.4`, `node@24.15.0`, `eslint@10.16.0`.
