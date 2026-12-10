# T1: TypeScript language baseline

Status: decided on 2026-12-05. The Node.js types were revised on 2026-12-07 to follow the lowered consumer minimum of [T1]. On 2026-12-10 the record added that the `@types/node` pin does not keep out APIs newer than that minimum.

Every external claim below carries a source tag such as [S1]. The Sources section maps each tag to a URL and the date it was accessed. The runtime, package manager, and Node.js versions come from [docs/decisions/t1-runtime.md](t1-runtime.md), tagged [T1].

## Candidates

### Compiler

| Candidate | What it is | Version checked |
|---|---|---|
| TypeScript 7 | The native port of the compiler, published as the `typescript` package. It is the `latest` tag on npm [S1] [S10] | 7.0.2 |
| TypeScript 6 | The last release based on the JavaScript codebase [S2] | 6.0.3 [S10] |
| TypeScript 7 with the 6 API alongside | `tsc` from 7, and `typescript` aliased to `@typescript/typescript6` for tools that import the compiler API [S1] | 7.0.2 and 6.0.2 of the compatibility package |
| Node.js type stripping alone | Node.js erases types and runs the file. It performs no type checking [S5] | Node.js 26.13.0 |

Tools that only erase or transpile types are not compiler candidates. The Issue fixes the official compiler as the reference for type errors, and Node.js type stripping, the one such tool this record checks, reports none [S5]. A later Issue may pick one to emit JavaScript, and none of them replaces `tsc` as the type checker.

### Module system

| Candidate | What it is |
|---|---|
| ES modules only | `"type": "module"` in `package.json`, `module` set to `nodenext`, and a package `exports` map |
| Dual ES module and CommonJS | Two builds of every file, selected by the `import` and `require` conditions of `exports` |
| CommonJS only | `"type": "commonjs"` and `require()` |

### Module resolution

| Candidate | What it is |
|---|---|
| `nodenext` | Resolves the way Node.js resolves, with mandatory file extensions [S4] |
| `bundler` | Resolves the way bundlers do, with no extension on relative imports [S3] |

## Comparison

The criteria come from the Issue: the compiler is the reference for type errors, the built output runs on the runtime from [T1], and syntax that type stripping cannot erase has a rule.

### Compiler

| Criterion | TypeScript 7 | TypeScript 6 | 7 with the 6 API alongside | Type stripping alone |
|---|---|---|---|---|
| Reports type errors | Yes | Yes | Yes | No [S5] |
| Same results as the other line | Code that compiles cleanly on 6 compiles identically on 7 [S1]. The spike type-checks and emits the same files on both | Same | Same | Not applicable |
| Support horizon | New features and fixes continue on 7 [S1] | 6 is the last release of its codebase [S2] | Same as 7 | Not applicable |
| Compiler API for tools | None in 7.0. A new, different API is expected in a later 7 release [S1] | Yes | Yes, through the alias | Not applicable |
| typescript-eslint peer range | 8.74.0 declares a `typescript` peer range whose upper bound sits just above 6.0, so it does not accept 7 [S10] | Accepted | Accepted through the alias | Not applicable |
| Vue, MDX, Astro, Svelte, Angular templates | Not yet supported [S1] | Supported | Editors use 6 [S1] | Not applicable |
| Build time | 8x to 12x faster than 6 on large open source projects [S1]. Not measured in this spike | Baseline | Same as 7 for `tsc` | Not applicable |
| Settings that 6 deprecated | Hard errors [S1] | Warnings that a setting can silence [S2] | Same as 7 | Not applicable |
| Packages and pins | One package | One package | Two packages and two pins, plus the `tsc6` binary | None |

### Module system

| Criterion | ES modules only | Dual | CommonJS only |
|---|---|---|---|
| Runs the built output on the minimum Node.js from [T1] | Yes. The spike runs it on Node.js 24.15.0 and 26.13.0 | Not spiked | Not spiked |
| Reachable from CommonJS consumers on the minimum Node.js from [T1] | Yes, through `require()` with no flag and no warning, as long as no module in the graph uses top-level await [S6]. The spike shows both the pass and the failure | Yes | Yes |
| Reachable from TypeScript consumers | Type-checks under `node20` and `nodenext`. Rejected with TS1479 under `node16` and `node18` [S4] | Type-checks under all of them, with two sets of declarations | Type-checks under all of them |
| Source runs directly on Node.js | Yes, as an ES module through type stripping [S5] | Yes | Yes, with `require()` and no `import` |
| Risk of two copies of one package | None | Yes, when both builds load in one process [S8] | None |

### Module resolution

| Criterion | `nodenext` | `bundler` |
|---|---|---|
| Rejects an import Node.js cannot resolve | Yes. An extensionless relative import fails with TS2835 | No. The spike type-checks it, and Node.js then fails with `ERR_MODULE_NOT_FOUND` [S7] |
| Runs the source through Node.js | Yes | Not without extensions |
| Needs a bundler | No | Yes, it is meant for bundlers [S3] |

Findings that drive the decision:

- TypeScript 7 adopts the defaults of 6 and turns 6's deprecations into hard errors. The legacy Node.js 10 resolution, the `classic` resolution, `amd`, `umd`, and `system` module outputs, and the ES5 target are gone [S1]. The spike confirms it from `tsc --all`: the resolution values are only `node16`, `nodenext`, and `bundler`.
- TypeScript 7 ships no compiler API, so tools that import `typescript` stay on 6 until a later 7 release adds one [S1]. Because typescript-eslint caps its peer range just above 6.0 [S10], the choice of a linter in a later Issue can require the alias. The spike installs both lines side by side, and `tsc` runs 7.0.2, `tsc6` runs 6.0.3, and `require("typescript")` loads 6.0.3.
- Node.js ignores `tsconfig.json`, runs files that hold only erasable syntax, and refuses to strip types inside `node_modules` [S5]. A published package therefore ships JavaScript and declaration files, and its sources run directly only inside the repository.
- Node.js 26.0.0 removed the flag that transformed enums and similar syntax [S5], and on the 24 line of the consumer minimum from [T1] that flag is still experimental [S12], so neither runs them from source without it.
- Node.js requires file extensions in `import` [S7]. `rewriteRelativeImportExtensions` lets the source import `./x.ts`, which Node.js runs directly, and rewrites the specifier to `./x.js` in the emitted JavaScript.
- The declaration files keep the `.ts` extension in relative specifiers. A consumer on 7.0.2 and one on 6.0.3 both type-check against them.
- `nodenext` is the only module setting of TypeScript 7.0.2 that follows the Node.js release line beyond Node.js 20 [S4]. `node20` is fixed.
- Node.js 26.13.0 and 26.14.0 embed V8 14.6, and Node.js 24.15.0 embeds V8 13.6 [S9]. The spike runs ES2025 syntax and library features on 24.15.0 and 26.13.0.
- No `@types/node` release matches the consumer minimum of [T1]. The 24 line has no release numbered 24.14 to 24.18, and no 24.13 release followed 24.19.0 [S10]. `@types/node` 24.19.4 declares APIs tagged `@since v24.16.0` to `@since v24.19.0`, and one tagged `@since v26.4.0`. `@types/node` 24.13.6, the last 24.13 release, declares none tagged after `@since v24.13.0`, so it also lacks the APIs tagged `@since v24.14.0` and `@since v24.15.0` that the minimum has. `crypto.randomUUIDv7` was added in Node.js 24.16.0 [S13]. The spike type-checks a call to it with 24.19.4, and Node.js 24.15.0 has no such function.
- No tool chosen so far checks Node.js APIs against the consumer minimum either. Oxlint 1.96.0, the linter of [T2], lists no such rule [S14]. `n/no-unsupported-features/node-builtins` of eslint-plugin-n reads the `engines` field and reports built-in APIs the range lacks, static APIs only [S15], and its 18.6.0 release lists `crypto.randomUUIDv7` as supported from 24.16.0. Oxlint can load ESLint plugins as JS plugins, a feature still in alpha [S16]. Whether to adopt the rule that way is a toolchain choice, outside this record.

The top choices are TypeScript 7 and TypeScript 7 with the 6 API alongside, because type stripping alone checks no types, and 6 gives up the line that gets new work for a tool need that does not exist yet.

## Spike

The scripts run in temporary directories outside the repository, and no spike code is committed. Each script exits 0 when every check holds. The negative checks pass only when the compiler or Node.js rejects the input with the named error.

```bash
set -euo pipefail
# Needs pnpm and Node.js 24.15.0 or later on PATH, and network access to the npm registry.

ROOT=$(mktemp -d)
cd "$ROOT"
mkdir lib
cd lib

# 1. The library under test: ES module package, built with the chosen compiler and configuration.
cat > package.json <<'JSON'
{
  "name": "spike-lib",
  "version": "0.0.0",
  "type": "module",
  "engines": { "node": ">=24.15.0" },
  "exports": { ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" } },
  "files": ["dist"],
  "devDependencies": { "typescript": "7.0.2", "@types/node": "24.19.4" }
}
JSON
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "target": "es2025",
    "lib": ["es2025"],
    "module": "nodenext",
    "types": ["node"],
    "rewriteRelativeImportExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false,
    "skipLibCheck": false,
    "noEmit": true
  },
  "include": ["src"]
}
JSON
cat > tsconfig.build.json <<'JSON'
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "rootDir": "./src",
    "outDir": "./dist",
    "declaration": true
  }
}
JSON
cat > tsconfig.notypes.json <<'JSON'
{ "extends": "./tsconfig.json", "compilerOptions": { "types": [] } }
JSON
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
export const size: number = new Set([1, 2]).union(new Set([3])).size;
export const doubled = Iterator.from([1, 2, 3]).map((x) => x * 2).toArray();
export const sameYear = /(?<y>\d{4})-\d\d|\d\d-(?<y>\d{4})/v.exec("12-2026")?.groups?.["y"];
export const caseless = /(?i:a)b/.test("Ab");
export const tried: Promise<number> = Promise.try(() => 1);
export const timer: NodeJS.Timeout = setTimeout(() => {}, 0);
TS

pnpm install
test "$(pnpm exec tsc --version)" = "Version 7.0.2"

# 2. The compiler offers the values the decision uses, and the effective configuration holds every named option as accepted.
pnpm exec tsc --all > all-options.txt
grep -A3 -E '^--module, -m$' all-options.txt | grep -q 'node20, nodenext, preserve'
grep -A3 -E '^--moduleResolution$' all-options.txt | grep -q 'one of: node16, nodenext, bundler$'
grep -A3 -E '^--target, -t$' all-options.txt | grep -q 'es2025, esnext'
pnpm exec tsc -p tsconfig.json
pnpm exec tsc --showConfig -p tsconfig.json | tee effective.json
pnpm exec tsc --showConfig -p tsconfig.build.json | tee effective.build.json
node - <<'JS'
const fs = require("node:fs");
const check = (file, expected) => {
  const options = JSON.parse(fs.readFileSync(file, "utf8")).compilerOptions;
  for (const [key, value] of Object.entries(expected)) {
    if (JSON.stringify(options[key]) !== JSON.stringify(value)) {
      throw new Error(`${file}: ${key} is ${JSON.stringify(options[key])}, expected ${JSON.stringify(value)}`);
    }
  }
};
check("effective.json", {
  target: "es2025", lib: ["es2025"], module: "nodenext", moduleResolution: "nodenext", types: ["node"],
  rewriteRelativeImportExtensions: true, erasableSyntaxOnly: true, verbatimModuleSyntax: true, isolatedModules: true,
  strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true, noImplicitOverride: true,
  noImplicitReturns: true, noFallthroughCasesInSwitch: true, noUncheckedSideEffectImports: true,
  noUnusedLocals: false, noUnusedParameters: false, noPropertyAccessFromIndexSignature: false, skipLibCheck: false,
  noEmit: true, allowImportingTsExtensions: true,
});
check("effective.build.json", { noEmit: false, rootDir: "./src", outDir: "./dist", declaration: true, module: "nodenext" });
JS

# 3. Each strictness option rejects the code it exists for. A source file is added, checked, and removed.
reject() { # name, expected error code, source
  printf '%s\n' "$3" > src/neg.ts
  if OUT=$(pnpm exec tsc -p tsconfig.json 2>&1); then rm src/neg.ts; echo "$1: accepted, expected $2"; exit 1; fi
  rm src/neg.ts
  case "$OUT" in *"$2"*) echo "rejected $1 with $2" ;; *) echo "$1: wrong error: $OUT"; exit 1 ;; esac
}
accept() { # name, source
  printf '%s\n' "$2" > src/pos.ts
  pnpm exec tsc -p tsconfig.json
  rm src/pos.ts
  echo "accepted $1"
}
reject "enum"                       TS1294  'export enum E { A }'
reject "const enum"                 TS1294  'export const enum E { A }'
reject "namespace with a value"     TS1294  'export namespace N { export const x = 1 }'
reject "parameter property"         TS1294  'export class C { constructor(public x: number) {} }'
reject "import equals"              TS1294  'import fs = require("node:fs"); export { fs };'
reject "export equals"              TS1294  'const a = 1; export = a;'
reject "angle-bracket assertion"    TS1294  'export const n = <number>1;'
reject "type imported as value"     TS1484  'import { Greeting } from "./greet.ts"; export const g: Greeting = { text: "a" };'
reject "type re-exported as value"  TS1205  'export { Greeting } from "./greet.ts";'
reject "explicit undefined"         TS2375  'import type { Greeting } from "./greet.ts"; export const g: Greeting = { text: "a", name: undefined };'
reject "unchecked index"            TS2322  'const a: number[] = []; export const x: number = a[0];'
reject "null into string"           TS2322  'export const s: string = null;'
reject "missing override"           TS4114  'class A { m() {} } export class B extends A { m() {} }'
reject "implicit return"            TS7030  'export function f(x: boolean): number | undefined { if (x) { return 1; } }'
reject "switch fallthrough"         TS7029  'export function f(x: number) { switch (x) { case 1: console.log(1); case 2: break; } }'
reject "unresolved side-effect import" TS2882 'import "./does-not-exist.ts";'
reject "extensionless relative import" TS2835 'import { greet } from "./greet"; export { greet };'
reject "unknown catch variable"     TS18046 'try {} catch (e) { e.message; }'
accept "namespace with only types"  'export namespace N { export type X = string }'
accept "unused local and parameter" 'export function f(unusedParameter: number) { const unusedLocal = 1; return 0; }'
accept "dot access on index signature" 'declare const r: Record<string, number>; export const v: number | undefined = r.key;'
# The Node.js types admit an API newer than the consumer minimum, and only a run on the minimum lacks it.
accept "API newer than the consumer minimum" 'import { randomUUIDv7 } from "node:crypto"; export const id: string = randomUUIDv7();'
if [ "$(node --version)" = "v24.15.0" ]; then
  test "$(node -p 'typeof require("node:crypto").randomUUIDv7')" = "undefined"
  echo "the consumer minimum has no crypto.randomUUIDv7"
fi
if OUT=$(pnpm exec tsc -p tsconfig.notypes.json 2>&1); then echo "Node.js globals resolved without types"; exit 1; fi
case "$OUT" in *TS2304*) echo "an empty types list leaves Node.js globals unresolved" ;; *) echo "wrong error: $OUT"; exit 1 ;; esac

# 4. The decorator gap: tsc accepts a decorator, and Node.js rejects the same file.
printf 'function d(_t: unknown, _c: ClassDecoratorContext) {}\n@d export class C {}\n' > src/dec.ts
pnpm exec tsc -p tsconfig.json
if node src/dec.ts 2>/dev/null; then echo "Node.js ran a decorator"; exit 1; fi
rm src/dec.ts

# 5. A bundler-style resolution accepts an import that Node.js cannot resolve.
printf 'import { greet } from "./greet";\nexport const g = greet("x");\n' > src/ext.ts
pnpm exec tsc -p tsconfig.json --module preserve --moduleResolution bundler
OUT=$(node src/ext.ts 2>&1 || true)
case "$OUT" in *ERR_MODULE_NOT_FOUND*) echo "bundler resolution accepted what Node.js rejects" ;; *) echo "expected ERR_MODULE_NOT_FOUND: $OUT"; exit 1 ;; esac
rm src/ext.ts

# 6. The built output runs on Node.js, and so does the source through type stripping.
pnpm exec tsc -p tsconfig.build.json
grep -q 'from "./greet.js"' dist/index.js
grep -q 'from "./greet.ts"' dist/index.d.ts
test "$(node -e 'import("./dist/index.js").then(async (m) => console.log(m.size, m.sameYear, m.caseless, await m.tried))')" = "3 2026 true 1"
test "$(node -e 'import("./src/index.ts").then((m) => console.log(m.size))')" = "3"
pnpm pack --pack-destination "$ROOT/pack"
tar tzf "$ROOT/pack/spike-lib-0.0.0.tgz" | grep -q 'package/dist/index.js'
! tar tzf "$ROOT/pack/spike-lib-0.0.0.tgz" | grep -q 'package/src/'

# 7. Consumers of the packed library.
consumer() { # directory, module setting, package type, TypeScript version
  mkdir "$ROOT/$1"
  cd "$ROOT/$1"
  cat > package.json <<JSON
{
  "name": "$1", "version": "0.0.0", "private": true $3,
  "dependencies": { "spike-lib": "file:../pack/spike-lib-0.0.0.tgz" },
  "devDependencies": { "typescript": "$4", "@types/node": "24.19.4" }
}
JSON
  cat > tsconfig.json <<JSON
{ "compilerOptions": { "target": "es2025", "lib": ["es2025"], "module": "$2", "types": ["node"], "strict": true, "noEmit": true }, "include": ["src"] }
JSON
  mkdir src
  printf 'import { greet, size, type Greeting } from "spike-lib";\nexport const g: Greeting = greet("x");\nexport const n: number = size;\n' > src/main.ts
  pnpm install --silent
  cd "$ROOT/lib"
}
consumer esm-nodenext nodenext ', "type": "module"' 7.0.2
consumer esm-nodenext-ts6 nodenext ', "type": "module"' 6.0.3
consumer cjs-node16 node16 '' 7.0.2
consumer cjs-node18 node18 '' 7.0.2
consumer cjs-node20 node20 '' 7.0.2
consumer cjs-nodenext nodenext '' 7.0.2
for ok in esm-nodenext esm-nodenext-ts6 cjs-node20 cjs-nodenext; do
  (cd "$ROOT/$ok" && pnpm exec tsc -p tsconfig.json) && echo "consumer $ok type-checks"
done
for bad in cjs-node16 cjs-node18; do
  if OUT=$(cd "$ROOT/$bad" && pnpm exec tsc -p tsconfig.json 2>&1); then echo "$bad type-checked"; exit 1; fi
  case "$OUT" in *TS1479*) echo "consumer $bad rejected with TS1479" ;; *) echo "$bad: wrong error: $OUT"; exit 1 ;; esac
done
# A CommonJS consumer loads the ES module with require(), with no flag and no warning.
cd "$ROOT/cjs-nodenext"
ERR=$(node -e 'const m = require("spike-lib"); if (m.size !== 3 || typeof m.greet !== "function") process.exit(1)' 2>&1)
test -z "$ERR"
# A top-level await in the module graph breaks require() on Node.js.
mkdir -p "$ROOT/tla"
echo '{"type":"module"}' > "$ROOT/tla/package.json"
echo 'export const x = await Promise.resolve(1);' > "$ROOT/tla/m.js"
cd "$ROOT/tla"
test "$(node -e 'try { require("./m.js") } catch (e) { console.log(e.code) }')" = "ERR_REQUIRE_ASYNC_MODULE"

# 8. The previous compiler line accepts the same configuration and emits the same files.
cd "$ROOT"
mkdir lib6
cp -R lib/src lib/tsconfig.json lib/tsconfig.build.json lib/package.json lib6/
cd lib6
node -e 'const fs = require("node:fs"); const p = JSON.parse(fs.readFileSync("package.json", "utf8")); p.devDependencies.typescript = "6.0.3"; fs.writeFileSync("package.json", JSON.stringify(p, null, 2))'
pnpm install
test "$(pnpm exec tsc --version)" = "Version 6.0.3"
pnpm exec tsc -p tsconfig.json
pnpm exec tsc -p tsconfig.build.json
diff -r dist "$ROOT/lib/dist"

# 9. TypeScript 7 next to the TypeScript 6 API, for tools that import the compiler API.
cd "$ROOT"
mkdir sbs
cd sbs
cat > package.json <<'JSON'
{
  "name": "sbs", "version": "0.0.0", "private": true,
  "devDependencies": { "@typescript/native": "npm:typescript@7.0.2", "typescript": "npm:@typescript/typescript6@6.0.2" }
}
JSON
pnpm install
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
test "$(pnpm exec tsc6 --version)" = "Version 6.0.3"
test "$(node -p 'require("typescript").version')" = "6.0.3"
echo "all checks passed"
```

### Effective configuration

The output of the compiler for the two configurations the spike writes. `tsc --showConfig` prints it, and the spike asserts each named option against it. Options that the files do not write but that appear here, `moduleResolution`, `moduleDetection`, `isolatedModules`, `preserveConstEnums`, and `allowImportingTsExtensions`, are implied by the written ones. The `exclude` entry of the second output is the build directory, shown with the temporary path replaced.

`tsconfig.json`, the type check:

```json
{
    "compilerOptions": {
        "erasableSyntaxOnly": true,
        "exactOptionalPropertyTypes": true,
        "lib": [
            "es2025"
        ],
        "module": "nodenext",
        "noEmit": true,
        "noFallthroughCasesInSwitch": true,
        "noImplicitReturns": true,
        "noPropertyAccessFromIndexSignature": false,
        "noUncheckedIndexedAccess": true,
        "noUnusedLocals": false,
        "noUnusedParameters": false,
        "noImplicitOverride": true,
        "noUncheckedSideEffectImports": true,
        "rewriteRelativeImportExtensions": true,
        "skipLibCheck": false,
        "strict": true,
        "target": "es2025",
        "types": [
            "node"
        ],
        "verbatimModuleSyntax": true,
        "moduleResolution": "nodenext",
        "moduleDetection": "force",
        "isolatedModules": true,
        "preserveConstEnums": true,
        "allowImportingTsExtensions": true
    },
    "files": [
        "./src/greet.ts",
        "./src/index.ts"
    ],
    "include": [
        "src"
    ]
}
```

`tsconfig.build.json`, the build:

```json
{
    "compilerOptions": {
        "declaration": true,
        "erasableSyntaxOnly": true,
        "exactOptionalPropertyTypes": true,
        "lib": [
            "es2025"
        ],
        "module": "nodenext",
        "noEmit": false,
        "noFallthroughCasesInSwitch": true,
        "noImplicitReturns": true,
        "noPropertyAccessFromIndexSignature": false,
        "noUncheckedIndexedAccess": true,
        "noUnusedLocals": false,
        "noUnusedParameters": false,
        "noImplicitOverride": true,
        "noUncheckedSideEffectImports": true,
        "outDir": "./dist",
        "rewriteRelativeImportExtensions": true,
        "rootDir": "./src",
        "skipLibCheck": false,
        "strict": true,
        "target": "es2025",
        "types": [
            "node"
        ],
        "verbatimModuleSyntax": true,
        "moduleResolution": "nodenext",
        "moduleDetection": "force",
        "isolatedModules": true,
        "preserveConstEnums": true,
        "allowImportingTsExtensions": true
    },
    "files": [
        "./src/greet.ts",
        "./src/index.ts"
    ],
    "include": [
        "src"
    ],
    "exclude": [
        "<temp dir>/lib/dist"
    ]
}
```

### Results

The script exited 0 on 2026-12-05 on macOS with Node.js 26.13.0, the consumer minimum from [T1] at that time, and pnpm 12.17.0 from `PATH`. With `@types/node` moved to 24.19.4, it exited 0 again on 2026-12-07 under the same conditions, once with Node.js 24.15.0, the lowered consumer minimum, first on `PATH`, and once with Node.js 26.13.0. With the check of an API newer than the consumer minimum added, it exited 0 again on 2026-12-10 under the same conditions, once with each of the two.

| Observation | Result |
|---|---|
| `tsc` 7.0.2 type-checks the library with the chosen configuration | Passed |
| The effective configuration holds every named option with the chosen value | Passed |
| Each rejected construct fails with the named error code | All 18 failed as expected. Namespaces that hold only types, unused locals and parameters, and dot access on an index signature type-check |
| An API newer than the consumer minimum | A call to `crypto.randomUUIDv7` type-checks with `@types/node` 24.19.4, and `typeof` of it is `undefined` on Node.js 24.15.0 |
| An empty `types` list leaves Node.js globals unresolved | Failed with TS2304, so `types` must name `node` |
| A decorator | `tsc` accepts it, and Node.js 24.15.0 and 26.13.0 reject the file with a syntax error |
| Bundler-style resolution on an extensionless import | `tsc` accepts it, and Node.js fails with `ERR_MODULE_NOT_FOUND` |
| The built output runs, and its imports are rewritten to `./greet.js` | Passed, and the ES2025 syntax and library features ran |
| The source runs through type stripping | Passed, with the `.ts` specifiers |
| The packed tarball holds `dist` and no `src` | Passed |
| TypeScript consumers of the tarball | `nodenext` ES module with 7.0.2 and with 6.0.3, and CommonJS under `node20` and `nodenext`, type-check. CommonJS under `node16` and `node18` fail with TS1479 |
| A CommonJS consumer calls `require()` on the package | Passed with no output on stderr |
| `require()` of a module graph with top-level await | Fails with `ERR_REQUIRE_ASYNC_MODULE` |
| TypeScript 6.0.3 with the same files | Type-checks and emits files identical to 7.0.2 |
| `typescript` aliased to 6 next to 7 | `tsc` prints 7.0.2, `tsc6` prints 6.0.3, and `require("typescript")` loads 6.0.3 |

Not verified:

- Windows and Linux, because the spike ran on macOS only.
- The pinned pnpm 12.26.0 from [T1]. The spike ran with pnpm 12.17.0 from `PATH`, and no check used a pnpm feature that differs between the two, which is itself unchecked.
- Whether typescript-eslint, or any tool, works with the 6 alias. The record relies on the registry peer range and on the alias install.
- Build time. The record cites the TypeScript team's numbers [S1] and measured nothing.
- Declaration files with `.ts` specifiers under compilers older than the two tested, and under tools that bundle declarations.
- Project references and `tsc --build`.
- Tests, JSX, and the DOM library. The configuration includes `src` only, and no DOM library is loaded.
- The dual and CommonJS-only module systems were compared from documentation, and no spike ran for them.

## Decision

| Item | Decision |
|---|---|
| Compiler | TypeScript 7, the `typescript` package, as the type checker and the emitter of declaration files. A build may use another tool to emit JavaScript, and `tsc` still checks the types |
| Version pinning | An exact version in `devDependencies`, recorded in the lockfile, per [T1] |
| Tools that need the compiler API | Added only by the Issue that adds such a tool, with `typescript` aliased to `@typescript/typescript6` and `@typescript/native` aliased to `typescript` 7, as the spike installs it |
| Module system | ES modules only: `"type": "module"`, `module` set to `nodenext`, a package `exports` map with the `types` condition first [S8], and no top-level await in any module a consumer can reach |
| Module resolution | `nodenext`, implied by `module` |
| Relative imports | Written with the real `.ts` extension, and rewritten to `.js` by the build |
| Language level | `target` and `lib` both `es2025`, and no DOM library |
| Node.js types | `types` is `["node"]`, with `@types/node` on the major line of the consumer minimum from [T1]. The requirement of [T1] that code cannot type-check against an API the minimum lacks is not met: no `@types/node` release matches Node.js 24.15.0, and the 24 line admits APIs added after it. Pinning 24.13.6 instead would reject APIs the minimum has, and no tool chosen so far checks such a call. Only a run on Node.js 24.15.0 reports such a call, and only for code the run reaches |
| Configuration files | `tsconfig.json` type-checks with `noEmit`, and `tsconfig.build.json` extends it for the build |
| Syntax type stripping cannot erase | Not allowed. `erasableSyntaxOnly` rejects enums, namespaces with values, parameter properties, `import =`, `export =`, and angle-bracket assertions. It does not reject decorators, so decorators are also not allowed, and a later Issue must make a decorator fail CI in every source file |

Pinned values at the time of this decision:

| Field | Value | Basis |
|---|---|---|
| `typescript` | `7.0.2` | The `latest` tag on npm [S10] |
| `@types/node` | `24.19.4` | The newest release on npm of the 24 line, the line of the consumer minimum [S10] |
| `@typescript/typescript6`, when needed | `6.0.2` | The `latest` tag of the compatibility package [S10] |

These values are a snapshot and this record is not updated when they move. `package.json` and the lockfile hold the current ones. The rule is the decision: the newest stable release of the `typescript` package, pinned exactly, and moved by a reviewed change, because upgrades can add errors under the strict family [S3].

The settings every later Issue applies:

```json
{
  "compilerOptions": {
    "target": "es2025",
    "lib": ["es2025"],
    "module": "nodenext",
    "types": ["node"],
    "rewriteRelativeImportExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false,
    "skipLibCheck": false,
    "noEmit": true
  },
  "include": ["src"]
}
```

`tsconfig.build.json` adds `noEmit` as `false`, `rootDir` as `./src`, `outDir` as `./dist`, and `declaration` as `true`.

Strictness options, each with its reason:

| Option | Value | Reason | Spike check |
|---|---|---|---|
| `strict` | `true` | Enables the strict family. It is the default in TypeScript 7 [S1], and it is written out so the file does not depend on a default that a tool on another line may not share. New releases can add checks under it [S3], which is why the compiler is pinned exactly | A `null` assigned to a `string` fails with TS2322, and an unknown catch variable fails with TS18046 |
| `noUncheckedIndexedAccess` | `true` | An index or a record lookup can miss, and the type says `undefined` instead of lying [S3] | `a[0]` assigned to `number` fails with TS2322 |
| `exactOptionalPropertyTypes` | `true` | A missing property and a property set to `undefined` are different values to an `in` check, and the type keeps them apart [S3] | An explicit `undefined` on an optional property fails with TS2375 |
| `noImplicitOverride` | `true` | A rename in a base class cannot silently orphan an override [S3] | A missing `override` fails with TS4114 |
| `noImplicitReturns` | `true` | A function cannot fall off the end on one path and return a value on another [S3] | Fails with TS7030 |
| `noFallthroughCasesInSwitch` | `true` | A `case` that runs into the next one is almost always a missing `break` [S3] | Fails with TS7029 |
| `noUncheckedSideEffectImports` | `true` | An `import "x"` that resolves to nothing is a typo, not a plugin. It is the default in TypeScript 7 [S1] and written out for the same reason as `strict` [S3] | A missing file fails with TS2882 |
| `verbatimModuleSyntax` | `true` | Node.js cannot know whether an import names a type, so an import without `type` is a runtime error. The option makes the compiler report it, and it implies `isolatedModules` [S3] [S5] | A type imported as a value fails with TS1484, and a type re-exported as a value fails with TS1205 |
| `erasableSyntaxOnly` | `true` | Source stays runnable by Node.js type stripping and by any tool that erases types [S3] [S5] | Seven constructs fail with TS1294 |
| `rewriteRelativeImportExtensions` | `true` | Node.js needs the extension in a relative import [S7], and this keeps the source runnable as written while the build emits `.js` [S5] | An extensionless relative import fails with TS2835 |
| `noUnusedLocals`, `noUnusedParameters` | `false` | Oxlint reports unused names, and its `eslint/no-unused-vars` rule set to `error` fails CI on an unused local and an unused parameter [T2]. Two reporters would duplicate each other. This is not a soundness check | An unused local and parameter type-check |
| `noPropertyAccessFromIndexSignature` | `false` | It changes how a property is written, not what the type says, because `noUncheckedIndexedAccess` already adds `undefined` | Dot access on an index signature type-checks |
| `skipLibCheck` | `false` | Declaration files of dependencies are checked, and the spike is clean with `@types/node`. Turning it on hides the errors of a broken dependency | The spike type-checks with it off |
| `types` | `["node"]` | TypeScript 7 loads no `@types` package by default [S1] | An empty list fails with TS2304 |
| `target`, `lib` | `es2025` | The newest named level of 7.0.2 [S11]. `nodenext` implies `esnext`, which moves with the compiler and can emit syntax Node.js 24.15.0 lacks [S4]. The spike runs ES2025 syntax and library calls on it. Node.js is the only runtime, so no DOM library is loaded | The built output runs on Node.js 24.15.0 |
| `module` | `nodenext` | The correct setting for any application or library that runs on Node.js [S3] [S4]. `node16` and `node18` cannot `require()` an ES module in the type system, and `node20` is a fixed mode below the Node.js 24 minimum | Consumers type-check as the Results list |

Why this one:

- TypeScript 7 is the line that receives work, and the spike shows it agrees with 6 on this configuration. The 6 API is a verified fallback, so the missing API does not block a tool that needs it.
- ES modules only has one build and one set of declarations. The Node.js 24.15.0 minimum from [T1] makes `require()` of an ES module work with no flag [S6], so CommonJS consumers keep access.
- `nodenext` rejects what Node.js would reject, so a green type check means the built output resolves.

Consequences:

- A TypeScript consumer that uses `node16` or `node18` as its module setting gets TS1479 when it imports a package built from this template. The template accepts that cost.
- No module in a published graph may use top-level await, because it breaks `require()` for CommonJS consumers.
- `exactOptionalPropertyTypes` makes the template's code stricter than much of the ecosystem's type declarations. Code that passes `undefined` to an optional property of a dependency must be written without it.
- Tools that import `typescript`, such as typescript-eslint, will need the alias when the lint Issue picks them. Editors on Vue, MDX, Astro, Svelte, and Angular templates use 6 [S1].
- The test, lint, and build Issues choose their tools. They must keep `tsc` as the type checker, make a decorator fail CI in every source file, by running each file through Node.js type stripping or by a lint rule, because the compiler would lower a decorator in the built output while the source no longer runs directly, and use the settings above.
- The CI job for the consumer minimum from [T1] must run the type check and the built output on Node.js 24.15.0, as the spike does.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| TypeScript 7 | A tool the template must use cannot work through the 6 alias, or the TypeScript team confirms a defect in 7 that wrongly accepts or rejects the template's code and no fix ships within 30 days | TypeScript 6.0.3, with its deprecation settings fixed first |
| The 6 alias | A later 7 release ships a compiler API that the tools support | Drop the alias |
| `typescript` pin | A new stable line becomes `latest` | Re-run the spike with the new line, then move the pin |
| ES modules only | A supported consumer needs `node16` or `node18` type-checking, or Node.js removes `require()` of ES modules | A dual build, with its own spike |
| `nodenext` | A later TypeScript adds a fixed mode for a newer Node.js and `nodenext` starts to differ from Node.js 24.15.0, or the spike fails after an upgrade | The fixed mode that matches the consumer minimum |
| `target` and `lib` at `es2025` | The consumer minimum rises to a Node.js that runs a newer level, and the spike passes on it | The newest named level the minimum runs |
| `erasableSyntaxOnly` | A feature the template must support needs an enum, a namespace with values, a parameter property, or a decorator, and Node.js adds no transform for it | A transforming runner or build, and drop the option |
| `exactOptionalPropertyTypes` | A dependency's published types force casts in the template's own code, and no local fix exists | Turn the option off |
| `noUnusedLocals` and `noUnusedParameters` off | Oxlint drops `eslint/no-unused-vars`, or the rule at `error` stops failing the unused local or parameter in the spike of [T2] | Turn both on, and turn `eslint/no-unused-vars` off |
| `skipLibCheck` off | A dependency ships declarations that fail the check, and the maintainers do not fix them | Turn it on |
| `@types/node` on the major line only | An `@types/node` release declares the APIs of Node.js 24.15.0 and none added after it, or a tool rejects a call to an API newer than the consumer minimum | That release or tool, with a spike check that a call to `crypto.randomUUIDv7` fails the type check |

## Sources

All sources were accessed on 2026-12-05. S9 and S10 were accessed again, and S12 for the first time, on 2026-12-07. S10 was accessed again, and S13 to S16 for the first time, on 2026-12-10.

| Tag | URL | Used for |
|---|---|---|
| T1 | docs/decisions/t1-runtime.md in this repository | Runtime, package manager, consumer minimum, and pinning rules |
| T2 | docs/decisions/t1-toolchain.md in this repository | The linter, and the rule that fails CI on unused names |
| S1 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ | TypeScript 7 defaults, hard errors for deprecated settings, no compiler API, the side-by-side package, unsupported embedded languages, build times |
| S2 | https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/ | TypeScript 6 as the last JavaScript-based release, and the deprecations |
| S3 | https://www.typescriptlang.org/tsconfig/ | Meaning of each option, the `isolatedModules` default under `verbatimModuleSyntax`, strict upgrades |
| S4 | https://www.typescriptlang.org/docs/handbook/modules/reference.html | `node16`, `node18`, `nodenext` differences, `require()` of an ES module in the type system, implied `esnext` |
| S5 | https://nodejs.org/docs/latest/api/typescript.html | Type stripping, no type checking, `tsconfig.json` ignored, unsupported syntax, decorators, no stripping in `node_modules`, removed transform flag |
| S6 | https://nodejs.org/docs/latest/api/modules.html | `require()` of an ES module and the top-level await limit |
| S7 | https://nodejs.org/docs/latest/api/esm.html | Mandatory file extensions in `import` |
| S8 | https://nodejs.org/docs/latest/api/packages.html | The `types` condition first, and the hazard of the `import` and `require` conditions |
| S9 | https://nodejs.org/dist/index.json | V8 version of Node.js 24.15.0, 26.13.0, and 26.14.0 |
| S10 | https://registry.npmjs.org/typescript, https://registry.npmjs.org/@types/node, https://registry.npmjs.org/@typescript/typescript6, and https://registry.npmjs.org/typescript-eslint | Latest versions, the typescript-eslint peer range, the releases of the `@types/node` 24 line, and the `@since` tags in the declarations of `@types/node` 24.19.4 and 24.13.6 |
| S11 | The output of `tsc --all` from typescript 7.0.2, run by the spike | Allowed `module`, `moduleResolution`, and `target` values and defaults |
| S12 | https://nodejs.org/docs/latest-v24.x/api/typescript.html | The `--experimental-transform-types` flag on the 24 line |
| S13 | https://nodejs.org/docs/latest-v24.x/api/crypto.html | The Node.js version that added `crypto.randomUUIDv7` |
| S14 | The output of `oxlint --rules` from oxlint 1.96.0 | The rules Oxlint offers |
| S15 | https://github.com/eslint-community/eslint-plugin-n/blob/master/docs/rules/no-unsupported-features/node-builtins.md and https://registry.npmjs.org/eslint-plugin-n | What `n/no-unsupported-features/node-builtins` checks, and the versions its 18.6.0 release records for `crypto.randomUUIDv7` |
| S16 | https://oxc.rs/docs/guide/usage/linter/js-plugins.html | Oxlint loading ESLint plugins as JS plugins, and their alpha status |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-05: `typescript@7.0.2`, `typescript@6.0.3`, `@typescript/typescript6@6.0.2`, `typescript-eslint@8.74.0`, `pnpm@12.17.0`, `node@26.13.0`, `node@26.14.0`, `node@26.0.0`. Checked the same way on 2026-12-07: `@types/node@24.19.4`, `node@24.15.0`. Checked the same way on 2026-12-10: `@types/node@24.19.0`, `@types/node@24.13.6`, `node@24.16.0`, `node@26.4.0`, `oxlint@1.96.0`, `eslint-plugin-n@18.6.0`.
