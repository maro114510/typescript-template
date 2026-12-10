# T1: Package artifact and consumer contract

Status: decided on 2026-12-07. On 2026-12-07 [T1] lowered the consumer minimum to Node.js 24.15.0, and [T2] moved `@types/node` to 24.19.4. Where this record names Node.js 26.13.0 as the consumer minimum or `@types/node` 26.6.11, [T1] and [T2] take precedence. The spike below ran only on Node.js 26.13.0 with `@types/node` 26.6.11, and was not repeated on the lowered minimum. Its check of a consumer below the minimum used Node.js 24.23.0, which is no longer below it.

Every external claim below carries a source tag such as [S1]. The Sources section maps each tag to a URL and the date it was accessed. Three records of this repository are cited by tag: the runtime, package manager, and Node.js versions from [docs/decisions/t1-runtime.md](t1-runtime.md) as [T1], the compiler and its settings from [docs/decisions/t1-typescript.md](t1-typescript.md) as [T2], and the tool per duty from [docs/decisions/t1-toolchain.md](t1-toolchain.md) as [T3].

The artifact is the package tarball that a release attaches. Publishing to the npm registry is out of scope, so the record decides what the tarball is, what a consumer can rely on in it, and how a generated repository stays unable to publish it by accident.

## Candidates

### Module format

[T2] decided this already, and this record checks that the tarball delivers it.

| Candidate | What it is |
|---|---|
| ES modules only | `"type": "module"`, one build, `.js` files that are ES modules |
| Dual ES module and CommonJS | Two builds, selected by the `import` and `require` conditions of `exports` |
| CommonJS only | `"type": "commonjs"` and `require()` |

### Entry points

| Candidate | What it is |
|---|---|
| One entry in `exports` | `exports` holds the `.` entry and `./package.json`, and no other path resolves [S1] |
| `exports` with the legacy fields | The same `exports`, plus top-level `main` and `types`. The TypeScript handbook documents `main` and `types` as the way to point at declarations [S7] |
| Legacy fields only | `main` and `types`, with no `exports`, so every file in the package is importable |
| `exports` with a subpath pattern | `"./*": "./dist/*.js"`, so every built file is public |

### Declaration files

| Candidate | What it is |
|---|---|
| `tsc` emits them next to the JavaScript | `declaration: true` in `tsconfig.build.json`, per [T2] and [T3] |
| One bundled declaration file | A build tool merges them. [T3] records that `vp pack` warns that its declaration generator is deprecated on TypeScript 7.0 |
| Hand-written `.d.ts` files | Declarations kept in step with the code by hand |
| Ship the TypeScript source | Consumers load `.ts` files and Node.js strips the types |

### Files in the tarball

| Candidate | What it is |
|---|---|
| Allowlist | `"files": ["dist"]`, so the tarball holds `dist` and the files the package manager always adds [S2] |
| Denylist | A `.npmignore` that names what to leave out |
| Nothing declared | No `files` field and no `.npmignore`, so a `.gitignore` is used instead [S2] |

### Private by default

| Candidate | What it is |
|---|---|
| `"private": true` | The flag npm documents as the way to prevent accidental publication [S2] |
| No flag | Rely on nobody running a publish command |

### Minimum Node.js for consumers

| Candidate | What it is |
|---|---|
| 26.13.0 | The first LTS release of Node.js 26, the value of [T1] |
| The line of Node.js 24 | A lower minimum that the library also runs on, as the spike shows |

## Comparison

The criteria come from the Issue: the contract is designed for consumers from the start, nothing a consumer should not receive ships, and the minimum stays consistent with [T1].

### Module format

| Criterion | ES modules only | Dual | CommonJS only |
|---|---|---|---|
| Consistent with [T2] | Yes, it is the decision there | No | No |
| Reachable from CommonJS consumers on the minimum Node.js | Yes, `require()` loads it with no flag and no warning, as long as no module in the graph uses top-level await [S6]. The spike checks it | Yes | Yes |
| Files in the tarball | One build and one set of declarations | Two of each | One |

### Entry points

| Criterion | One entry in `exports` | `exports` with legacy fields | Legacy fields only | Subpath pattern |
|---|---|---|---|---|
| Hides the files that are not the public interface | Yes. A deep import throws `ERR_PACKAGE_PATH_NOT_EXPORTED` [S1], and TypeScript reports TS2307. The spike checks both | Yes for `exports` readers. A reader of `main` ignores `exports` | No, every file is importable | No, every built file is public |
| Resolves for TypeScript consumers | Yes under `nodenext` for an ES module consumer on every tested compiler line, and for a CommonJS consumer from TypeScript 5.9.3, as the findings say. A `node10` consumer fails, and TypeScript 7 removes that setting [S9] | Yes for `exports` readers, and a `node10` reader uses `main` and `types` [S7] | Yes, by the handbook route [S7] | Not spiked |
| Fields to keep in step | One | Three, which can disagree | Two | One, and its pattern |
| Changes of the public interface are visible in review | Yes, the map lists them | Yes | No | No, a new file in `dist` becomes public silently |

The `node10` row matters only to consumers on TypeScript 6 or older. The spike shows that `exports` alone leaves them with TS2307 and that TypeScript 7 rejects the setting with TS5108. [T2] already excludes CommonJS-mode consumers that use `node16` or `node18`, and this adds `node10` to the excluded resolutions. The spike shows that an ES module consumer type-checks under `node16` and `node18`, so those two settings are excluded for CommonJS-mode consumers only.

### Declaration files

| Criterion | `tsc` next to the JavaScript | Bundled file | Hand-written | TypeScript source |
|---|---|---|---|---|
| Same compiler as the type check | Yes | No, a second generator | No | Not applicable |
| Matches the code by construction | Yes | Yes | No | Not applicable |
| Works on TypeScript 7.0.2 with no warning | Yes. The spike builds with it | No, per [T3] | Yes | Not applicable |
| Consumers can load it | Yes, as the spike shows | Not spiked | Not spiked | No. Node.js refuses to strip types in files under `node_modules` [S5] |

### Files in the tarball

| Criterion | Allowlist | Denylist | Nothing declared |
|---|---|---|---|
| A new file at the repository root stays out | Yes | No, it ships until someone names it | No |
| A leaked secret, source, or test file stays out | Yes | Only when named | No. The spike's tarball holds `.env`, `src`, a test, notes, and `tsconfig.json` |
| `dist` ships when `.gitignore` lists it | Yes. The `files` field replaces the ignore files at the root [S3] | Yes, and a `.npmignore` also replaces `.gitignore` [S2] | No, a `.gitignore` that lists `dist` leaves it out [S2] |
| Fields to keep in step | One line | One file that grows | None |

### Private by default

| Criterion | `"private": true` | No flag |
|---|---|---|
| A publish command stops before it sends the tarball | Yes for `npm publish` and `pnpm publish`, checked against a local registry in the spike | No |
| The tarball still installs in a consumer | Yes, the spike installs it and runs it | Yes |
| A dry run is a guard | No. Both commands exit 0 on a private package under `--dry-run`, because the check sits in the publish step that a dry run skips [S4] [S8] | Not applicable |

### Minimum Node.js

| Criterion | 26.13.0 | Node.js 24 |
|---|---|---|
| Consistent with [T1] | Yes, it is the value there | No, [T1] decides that consumers on Node.js 22 or 24 are not supported |
| Runs the library | Yes, the spike runs the built output on it | Yes, the spike imports the library on Node.js 24.23.0 |

Findings that drive the decision:

- The two candidates for the minimum both run the library, so the minimum is a support promise and no measured floor. [T1] makes the promise, and this record only declares it.
- The declarations that `tsc` emits keep the `.ts` extension in their relative imports, for example `from "./greet.ts"`, while the JavaScript is rewritten to `.js`. The spike type-checks ES module consumers on TypeScript 5.0.4, 5.4.5, 5.9.3, 6.0.3, and 7.0.2 against them, and CommonJS consumers on the same lines, which the finding on consumer mode below limits. Each consumer that type-checks resolves the types: a string assigned to a number fails with TS2322.
- `"private": true` blocks the publish step of both package managers and nothing before it, so `--dry-run` reports success on a private package.
- The `files` field replaces the ignore files for the root [S3], so one allowlist decides the contents of the tarball, and a `.gitignore` that lists `dist` cannot remove it.
- A test file under `src` is built into `dist` and ships, unless the build configuration excludes it. A stale file in `dist` ships, unless the build removes `dist` first. An allowlist of `dist` cannot catch either.
- Vitest, the test tool of [T3], takes `*.test` and `*.spec` files with any of the extensions `ts`, `mts`, `cts`, and `tsx`, and takes `*.test-d` and `*.spec-d` files for type-level tests [S12]. An exclude of `*.test.ts` alone leaves the other patterns in `dist`. The wildcard `*` of `exclude` matches within one path segment [S13], so four patterns cover every name: `*.test.*`, `*.spec.*`, `*.test-d.*`, and `*.spec-d.*`. The spike builds one fixture for each and shows that dropping any one pattern ships its fixture.
- The same consumer type-checks differently by mode. An ES module consumer resolves on all five TypeScript lines. A CommonJS consumer, one without `"type": "module"`, fails with TS1479 on 5.4.5 and 5.0.4 and resolves on 5.9.3, 6.0.3, and 7.0.2, because TypeScript before 5.8 does not let `nodenext` require an ES module in the type system [S14]. The record promises the CommonJS case from 5.9.3, the lowest line the spike passed, and does not measure the lines between 5.4.5 and 5.9.3.
- The spike's tarball without `files` holds no `pnpm-lock.yaml`. npm's list of files that are always ignored includes it [S2].

The shape that follows is ES modules only, one entry, `tsc` declarations, an allowlist, the private flag, and 26.13.0.

## Spike

The script runs in a temporary directory outside the repository, and no spike code is committed. It exits 0 when every check holds. The negative checks pass only when the tool rejects the stale or forbidden input, and each control shows that the check above it can fail.

Nothing is published. The publish commands run against a registry on `127.0.0.1` that records its requests, with an authentication token that exists only for that address. The Node.js 24 check at the end downloads Node.js through pnpm.

```bash
set -euo pipefail
# Needs pnpm and Node.js 26.13.0 on PATH, the consumer minimum from t1-runtime.md, and network access to the npm registry.
# Nothing is published. The publish commands run against a registry on 127.0.0.1, and every other registry access is an install.

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
test "$(node -v)" = "v26.13.0"
ROOT=$(mktemp -d)
cd "$ROOT"

fails() { # name, expected text in the output, command...
  local name=$1 expect=$2
  shift 2
  if OUT=$("$@" 2>&1); then echo "$name: accepted its violation"; exit 1; fi
  case "$OUT" in *"$expect"*) echo "rejected $name" ;; *) echo "$name: wrong error: $OUT"; exit 1 ;; esac
}

# 1. A library with the chosen shape, plus files that must never ship.
mkdir lib
cd lib
mkdir src docs
cat > package.json <<'JSON'
{
  "name": "spike-lib",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "packageManager": "pnpm@12.26.0",
  "files": ["dist"],
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
    "./package.json": "./package.json"
  },
  "scripts": {
    "typecheck": "tsc -p tsconfig.json",
    "build": "node -e \"require('node:fs').rmSync('dist', { recursive: true, force: true })\" && tsc -p tsconfig.build.json"
  },
  "devDependencies": { "@types/node": "26.6.11", "typescript": "7.0.2" }
}
JSON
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
  "compilerOptions": { "noEmit": false, "declaration": true, "rootDir": "./src", "outDir": "./dist" },
  "exclude": ["src/**/*.test.*", "src/**/*.spec.*", "src/**/*.test-d.*", "src/**/*.spec-d.*"]
}
JSON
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
import assert from "node:assert/strict";
import { test } from "node:test";
import { greet } from "./greet.ts";
test("greet puts the name in the text", () => {
  assert.equal(greet("Ada").text, "Hello, Ada");
});
TS
# One fixture for every file name that Vitest takes as a test: the default include and the default typecheck include.
for f in greet.spec.ts greet.test-d.ts greet.spec-d.ts greet.test.mts; do cp src/greet.test.ts "src/$f"; done
echo 'SECRET=never-ship-this' > .env
echo 'notes' > docs/notes.md
echo '# spike-lib' > README.md
echo 'MIT' > LICENSE
printf 'node_modules\ndist\n.env\n' > .gitignore
pnpm install
test "$(pnpm --version)" = "12.26.0"
test "$(pnpm exec tsc --version)" = "Version 7.0.2"
pnpm run -s typecheck
pnpm run -s build


# 2. The build emits the library and its declarations, with relative specifiers rewritten to .js, and no test file.
for f in index.js index.d.ts greet.js greet.d.ts; do test -f "dist/$f"; done
# The files that the five test fixtures would emit, and the declarations or maps that no build emits.
for f in greet.test.js greet.test.d.ts greet.spec.js greet.spec.d.ts greet.test-d.js greet.test-d.d.ts greet.spec-d.js greet.spec-d.d.ts greet.test.mjs greet.test.d.mts index.js.map index.d.ts.map; do
  if test -e "dist/$f"; then echo "the build emitted dist/$f"; exit 1; fi
done
grep -q 'from "./greet.js"' dist/index.js
grep -q 'from "./greet.ts"' dist/index.d.ts # declarations keep the .ts specifier, which consumers resolve

# 3. The tarball holds the allowlist and nothing else, and no secret, source, test, configuration, or lockfile.
pnpm pack --out spike-lib.tgz > /dev/null
tar -tzf spike-lib.tgz | LC_ALL=C sort > files.txt
diff files.txt - <<'LIST'
package/LICENSE
package/README.md
package/dist/greet.d.ts
package/dist/greet.js
package/dist/index.d.ts
package/dist/index.js
package/package.json
LIST
TARBALL="$ROOT/lib/spike-lib.tgz"

# 4. Without the allowlist, the same tree ships its source, tests, notes, and secret. A negative control on a copy.
cd "$ROOT"
cp -R lib lib-noallow
cd lib-noallow
rm -rf node_modules spike-lib.tgz
node -e 'const fs = require("node:fs"); const p = JSON.parse(fs.readFileSync("package.json", "utf8")); delete p.files; fs.writeFileSync("package.json", JSON.stringify(p, null, 2))'
printf 'node_modules\n' > .gitignore
pnpm install > /dev/null
pnpm pack --out noallow.tgz > /dev/null
LEAK=$(tar -tzf noallow.tgz)
for f in package/.env package/src/greet.ts package/src/greet.test.ts package/docs/notes.md package/tsconfig.json; do
  case "$LEAK" in *"$f"*) echo "without files, the tarball holds $f" ;; *) echo "expected $f in the tarball without files"; exit 1 ;; esac
done
case "$LEAK" in *pnpm-lock.yaml*) echo "pnpm pack included the lockfile"; exit 1 ;; *) echo "pnpm pack leaves the lockfile out" ;; esac
# A .gitignore that lists dist leaves it out of a tarball that declares no files.
printf 'node_modules\ndist\n' > .gitignore
pnpm pack --out ignored.tgz > /dev/null
case "$(tar -tzf ignored.tgz)" in *package/dist/*) echo "dist shipped despite the .gitignore"; exit 1 ;; *) echo "a .gitignore that lists dist leaves it out of the tarball" ;; esac
cd "$ROOT"

# 5. A stale file in dist ships unless the build cleans dist first, and a test in src ships unless the build excludes it.
cd lib
echo 'export const stale = 1;' > dist/stale.js
pnpm pack --out stale.tgz > /dev/null
case "$(tar -tzf stale.tgz)" in *package/dist/stale.js*) echo "a stale file in dist ships" ;; *) echo "expected the stale file in the tarball"; exit 1 ;; esac
pnpm run -s build
test ! -e dist/stale.js
cp tsconfig.build.json tsconfig.build.bak
# One control per exclude pattern: with every other pattern in place and this one removed, the files only it matches are built.
set_exclude() { EXCL=$1 node -e 'const fs = require("node:fs"); const p = JSON.parse(fs.readFileSync("tsconfig.build.json", "utf8")); p.exclude = JSON.parse(process.env.EXCL); fs.writeFileSync("tsconfig.build.json", JSON.stringify(p, null, 2))'; }
ALL='["src/**/*.test.*", "src/**/*.spec.*", "src/**/*.test-d.*", "src/**/*.spec-d.*"]'
PATTERNS=("src/**/*.test.*" "src/**/*.spec.*" "src/**/*.test-d.*" "src/**/*.spec-d.*")
EMITTED=("greet.test.js greet.test.mjs" "greet.spec.js" "greet.test-d.js" "greet.spec-d.js")
for i in 0 1 2 3; do
  set_exclude "$(node -e 'console.log(JSON.stringify(JSON.parse(process.argv[1]).filter((_, j) => j !== Number(process.argv[2]))))' "$ALL" "$i")"
  pnpm run -s build
  for f in ${EMITTED[$i]}; do
    test -f "dist/$f"
    echo "without ${PATTERNS[$i]}, dist/$f ships"
  done
done
set_exclude '[]'
pnpm run -s build
for f in greet.test.js greet.spec.js greet.test-d.js greet.spec-d.js greet.test.mjs; do test -f "dist/$f"; done
echo "with no exclude, every test fixture is built"
cp tsconfig.build.bak tsconfig.build.json
pnpm run -s build
for f in greet.test.js greet.spec.js greet.test-d.js greet.spec-d.js greet.test.mjs; do
  if test -e "dist/$f"; then echo "the build emitted dist/$f"; exit 1; fi
done
# The tarball of the restored build is the expected list again.
pnpm pack --out final.tgz > /dev/null
tar -tzf final.tgz | LC_ALL=C sort | diff files.txt -
rm stale.tgz final.tgz tsconfig.build.bak
cd "$ROOT"

# 6. The package is private, and a publish is refused before it reaches any registry. The registry is a local server that records its requests.
cat > registry.mjs <<'JS'
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
const server = createServer((req, res) => {
  appendFileSync(process.argv[3], `${req.method} ${req.url}\n`);
  req.resume();
  req.on("end", () => {
    res.statusCode = req.method === "PUT" ? 200 : 404;
    res.setHeader("content-type", "application/json");
    res.end("{}");
  });
});
server.listen(0, "127.0.0.1", () => {
  appendFileSync(process.argv[2], String(server.address().port));
});
JS
: > port.txt
: > requests.txt
node registry.mjs port.txt requests.txt &
REGISTRY_PID=$!
trap 'kill $REGISTRY_PID 2>/dev/null || true' EXIT
until test -s port.txt; do sleep 0.1; done
PORT=$(cat port.txt)
REG="http://127.0.0.1:$PORT/"
printf '//127.0.0.1:%s/:_authToken=spike-token\n' "$PORT" > fake.npmrc
publish_env() { env npm_config_registry="$REG" npm_config_userconfig="$ROOT/fake.npmrc" "$@"; }
cd lib
fails "npm publish of a private package" "EPRIVATE" publish_env npm publish --registry "$REG"
fails "pnpm publish of a private package" "marked as private" publish_env pnpm publish --no-git-checks --registry "$REG"
if grep -q '^PUT ' "$ROOT/requests.txt"; then echo "a tarball reached the registry"; exit 1; fi
echo "no tarball reached the registry while the package is private"
# A dry run does not refuse a private package, so it is no guard against publishing.
publish_env npm publish --dry-run --registry "$REG" > /dev/null 2>&1
publish_env pnpm publish --dry-run --no-git-checks --registry "$REG" > /dev/null 2>&1
if grep -q '^PUT ' "$ROOT/requests.txt"; then echo "a tarball reached the registry"; exit 1; fi
echo "a dry run accepts the private package"
# The control: the same package without the flag reaches the registry, so the check above is not a dead path.
cd "$ROOT"
cp -R lib lib-public
cd lib-public
rm -rf node_modules
node -e 'const fs = require("node:fs"); const p = JSON.parse(fs.readFileSync("package.json", "utf8")); delete p.private; fs.writeFileSync("package.json", JSON.stringify(p, null, 2))'
pnpm install > /dev/null
publish_env pnpm publish --no-git-checks --registry "$REG" > /dev/null
grep -q '^PUT ' "$ROOT/requests.txt"
echo "a package without the private flag sends its tarball to the registry"
kill $REGISTRY_PID
cd "$ROOT"

# 7. A consumer installs the tarball on Node.js 26.13.0, the minimum, and uses only the entry points.
mkdir consumer
cd consumer
cat > package.json <<JSON
{
  "name": "consumer", "version": "0.0.0", "private": true, "type": "module",
  "packageManager": "pnpm@12.26.0",
  "dependencies": { "spike-lib": "file:$TARBALL" }
}
JSON
pnpm install > /dev/null
test "$(node -e 'import("spike-lib").then((m) => console.log(m.greet("Ada").text))')" = "Hello, Ada"
# A CommonJS consumer loads the ES module with require(), with no flag and no warning.
echo 'const m = require("spike-lib"); if (m.greet("Ada").text !== "Hello, Ada") process.exit(1)' > cjs.cjs
ERR=$(node cjs.cjs 2>&1)
test -z "$ERR"
test "$(node -p 'require("spike-lib/package.json").name')" = "spike-lib"
fails "a deep import of a built file" "ERR_PACKAGE_PATH_NOT_EXPORTED" node -e 'import("spike-lib/dist/greet.js")'
fails "a deep require of a built file" "ERR_PACKAGE_PATH_NOT_EXPORTED" node -e 'require("spike-lib/dist/greet.js")'
fails "a deep import of a source file" "ERR_PACKAGE_PATH_NOT_EXPORTED" node -e 'import("spike-lib/src/greet.ts")'

# 8. TypeScript consumers type-check the declarations under nodenext on every tested compiler line, as ES module and as CommonJS consumers.
#    The consumer assigns a string to a number to prove the types resolved and are not any.
mkdir ts
cd ts
mkdir src
cat > src/ok.ts <<'TS'
import { greet, type Greeting } from "spike-lib";
const g: Greeting = greet("Ada");
export const text: string = g.text;
TS
cat > src/wrong.ts <<'TS'
import { greet } from "spike-lib";
export const n: number = greet("Ada").text;
TS
cat > src/deep.ts <<'TS'
import { greet } from "spike-lib/dist/greet.js";
export const g = greet("Ada");
TS
cat > tsconfig.ok.json <<'JSON'
{ "compilerOptions": { "module": "nodenext", "target": "esnext", "types": [], "strict": true, "noEmit": true, "skipLibCheck": false }, "files": ["src/ok.ts"] }
JSON
cat > tsconfig.wrong.json <<'JSON'
{ "extends": "./tsconfig.ok.json", "files": ["src/wrong.ts"] }
JSON
cat > tsconfig.deep.json <<'JSON'
{ "extends": "./tsconfig.ok.json", "files": ["src/deep.ts"] }
JSON
# An ES module consumer ("type": "module") and a CommonJS consumer (no "type" field) of each line.
for v in 7.0.2 6.0.3 5.9.3 5.4.5 5.0.4; do
  for kind in esm cjs; do
    d="$kind-$v"
    mkdir "$d"
    cp -R src tsconfig.*.json "$d/"
    TYPE='"type": "module", '
    if test "$kind" = cjs; then TYPE=''; fi
    cat > "$d/package.json" <<JSON
{ "name": "ts-$d", "version": "0.0.0", "private": true, $TYPE"packageManager": "pnpm@12.26.0",
  "dependencies": { "spike-lib": "file:$TARBALL" }, "devDependencies": { "typescript": "$v" } }
JSON
    (
      cd "$d"
      pnpm install > /dev/null
      test "$(pnpm exec tsc --version)" = "Version $v"
      if test "$kind" = cjs && { test "$v" = 5.4.5 || test "$v" = 5.0.4; }; then
        # Before TypeScript 5.8, nodenext refuses a require() of an ES module in the type system.
        fails "a CommonJS consumer on $v" "TS1479" pnpm exec tsc -p tsconfig.ok.json
      else
        pnpm exec tsc -p tsconfig.ok.json
        fails "a string assigned to a number in $d" "TS2322" pnpm exec tsc -p tsconfig.wrong.json
        fails "a deep import in $d" "TS2307" pnpm exec tsc -p tsconfig.deep.json
      fi
    )
  done
done

# 9. The legacy node10 resolution ignores exports. TypeScript 7 removes it, and TypeScript 5 cannot resolve the package.
cd esm-7.0.2
echo '{ "extends": "./tsconfig.ok.json", "compilerOptions": { "module": "esnext", "moduleResolution": "node10" } }' > tsconfig.node10.json
fails "moduleResolution node10 on 7.0.2" "TS5108" pnpm exec tsc -p tsconfig.node10.json
cd ../esm-5.9.3
echo '{ "extends": "./tsconfig.ok.json", "compilerOptions": { "module": "esnext", "moduleResolution": "node10" } }' > tsconfig.node10.json
fails "moduleResolution node10 on 5.9.3" "TS2307" pnpm exec tsc -p tsconfig.node10.json
cd ..

# 9b. node16 and node18 resolve an ES module consumer, and they reject a CommonJS consumer, because they cannot require() an ES module.
for m in node16 node18; do
  echo "{ \"extends\": \"./tsconfig.ok.json\", \"compilerOptions\": { \"module\": \"$m\" } }" > "esm-7.0.2/tsconfig.$m.json"
  cp "esm-7.0.2/tsconfig.$m.json" "cjs-7.0.2/tsconfig.$m.json"
  (cd esm-7.0.2 && pnpm exec tsc -p "tsconfig.$m.json")
  echo "an ES module consumer type-checks under $m"
  (cd cjs-7.0.2 && fails "a CommonJS consumer under $m" "TS1479" pnpm exec tsc -p "tsconfig.$m.json")
done

# 10. The minimum is advisory to a consumer: a Node.js below it gets a notice at install time, and the install still exits 0.
cd "$ROOT"
mkdir below-min
cd below-min
cat > package.json <<JSON
{
  "name": "below-min", "version": "0.0.0", "private": true, "type": "module",
  "packageManager": "pnpm@12.26.0",
  "devEngines": { "runtime": { "name": "node", "version": "24.23.0", "onFail": "download" } },
  "dependencies": { "spike-lib": "file:$TARBALL" }
}
JSON
OUT=$(pnpm install 2>&1)
case "$OUT" in *"wants Node.js >=26.13.0, not 24.23.0"*) echo "pnpm reports the engines mismatch and installs" ;; *) echo "expected the engines notice: $OUT"; exit 1 ;; esac
test "$(pnpm exec node -v)" = "v24.23.0"
test "$(pnpm exec node -e 'import("spike-lib").then((m) => console.log(m.greet("Ada").text))')" = "Hello, Ada"
echo "all checks passed"
```

### Results

The script exited 0 on 2026-12-07 on macOS with the system Node.js 26.13.0, the consumer minimum from [T1], and pnpm 12.17.0 from `PATH`, which switched to the pinned 12.26.0 through the `packageManager` field.

| Observation | Result |
|---|---|
| The library type-checks and builds with `tsc` 7.0.2 and the settings of [T2] | Passed |
| `dist` holds the JavaScript and declarations of the two source files, and no file for any of the five test fixtures, no source map, and no declaration map | Passed |
| The JavaScript imports `./greet.js`, and the declarations import `./greet.ts` | Passed |
| The tarball holds exactly seven files: `LICENSE`, `README.md`, `package.json`, and four files of `dist` | Passed |
| The same tree without `files` ships `.env`, the source, a test, the notes, and `tsconfig.json`, and never the lockfile | Shown, as the control |
| The same tree without `files` and with a `.gitignore` that lists `dist` ships no `dist` | Shown |
| A stale file in `dist` ships, and the build removes it | Shown |
| Each of the four exclude patterns, dropped alone, ships the fixture that only it matches: `*.test.*` ships `greet.test.js` and `greet.test.mjs`, `*.spec.*` ships `greet.spec.js`, `*.test-d.*` ships `greet.test-d.js`, and `*.spec-d.*` ships `greet.spec-d.js`. With no exclude, all five ship | Shown, as the controls |
| After the exclude is restored, no fixture is built and the tarball is the seven-file list again | Passed |
| `npm publish` and `pnpm publish` of the private package exit non-zero with the private error, and no `PUT` reaches the registry | Passed |
| A dry run of both commands exits 0 on the private package | Shown |
| The same package without the flag sends its tarball with a `PUT` | Shown, as the control |
| `import` and `require()` load the tarball on Node.js 26.13.0 with no warning on stderr | Passed |
| `require("spike-lib/package.json")` resolves | Passed |
| A deep import and a deep `require()` of a built file, and a deep import of a source file, throw `ERR_PACKAGE_PATH_NOT_EXPORTED` | Passed |
| An ES module consumer under `nodenext` type-checks on 7.0.2, 6.0.3, 5.9.3, 5.4.5, and 5.0.4 | Passed on every line |
| A CommonJS consumer, with no `type` field, under `nodenext` | Type-checks on 7.0.2, 6.0.3, and 5.9.3. It fails with TS1479 on 5.4.5 and 5.0.4 |
| An ES module consumer under `node16` and under `node18`, on 7.0.2 | Type-checks |
| A CommonJS consumer under `node16` and under `node18`, on 7.0.2 | Fails with TS1479 |
| For every ES module consumer, and every CommonJS consumer that type-checks, a string assigned to a number fails with TS2322 and a deep import fails with TS2307 | Passed on every line |
| `moduleResolution` set to `node10` | TypeScript 7.0.2 fails with TS5108, and TypeScript 5.9.3 fails with TS2307 |
| A consumer on Node.js 24.23.0 installs the tarball | The install exits 0 and prints that the package wants Node.js `>=26.13.0`. The library imports and runs |

Not verified:

- Windows and Linux, because the spike ran on macOS only.
- A publish to the real npm registry, which is out of scope. The refusal is checked against a local server, so it shows how the two clients behave and says nothing about registry rules.
- Node.js 22, TypeScript older than 5.0, and the TypeScript lines between 5.4.5 and 5.9.3, where a CommonJS consumer starts to resolve.
- Bundlers and test runners as consumers. They read `exports` as Node.js does, which the record relies on and did not run.
- Tools that lint a package, such as a check of the `exports` map. This record adds no tool, and a check of that kind needs its own record under the rule of [T3] that each duty has one tool.
- A workspace with more than one package, and `pnpm pack` run from a subdirectory.
- A GitHub Actions run of any step. The CI and release Issues own that.

## Decision

| Item | Decision |
|---|---|
| Module format | ES modules only: `"type": "module"`, as [T2] decides |
| Entry points | One public entry, `.`, and `./package.json`. No `main`, no `types`, no `module`, and no subpath pattern |
| Declaration method | `tsc` emits them with `declaration: true`, next to the JavaScript in `dist`. No declaration maps and no source maps |
| Files in the tarball | `"files": ["dist"]`, plus the `package.json`, `README`, and `LICENSE` that the package manager always adds. The tarball holds nothing else |
| Files that never ship | Source, tests, configuration, documentation, lockfiles, environment files, and anything the repository root gains later. The allowlist excludes them by default |
| Minimum Node.js for consumers | 26.13.0, declared as `"engines": { "node": ">=26.13.0" }`, per [T1] |
| Private by default | `"private": true` in `package.json` |

The `package.json` of the template carries these fields, and nothing in them is a snapshot:

```json
{
  "private": true,
  "type": "module",
  "engines": { "node": ">=26.13.0" },
  "files": ["dist"],
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
    "./package.json": "./package.json"
  }
}
```

`tsconfig.build.json` extends `tsconfig.json`, sets `noEmit` to `false`, `declaration` to `true`, `rootDir` to `./src`, and `outDir` to `./dist` as [T2] says, and adds `"exclude": ["src/**/*.test.*", "src/**/*.spec.*", "src/**/*.test-d.*", "src/**/*.spec-d.*"]`. The build script removes `dist` with Node.js and then runs `tsc`, as `"build": "node -e \"require('node:fs').rmSync('dist', { recursive: true, force: true })\" && tsc -p tsconfig.build.json"`. It uses no `rm`, so the clean step does not depend on a POSIX shell.

The contract a consumer can rely on:

| Surface | Contract |
|---|---|
| Import path | `import` and `require()` of the package name load the `.` entry |
| Metadata | `<name>/package.json` resolves |
| Any other path | Not exported. Node.js throws `ERR_PACKAGE_PATH_NOT_EXPORTED`, and TypeScript reports TS2307 |
| Module system | ES modules. `require()` works on the minimum Node.js with no flag and no warning, as long as no module in the graph uses top-level await [T2] |
| Types | Declarations sit next to the JavaScript, and the `types` condition comes first [S1]. They type-check under `module` set to `nodenext` for an ES module consumer on TypeScript 5.0.4, 5.4.5, 5.9.3, 6.0.3, and 7.0.2, and for a CommonJS consumer, one without `"type": "module"`, on 5.9.3, 6.0.3, and 7.0.2 |
| Node.js | 26.13.0 or later. The field is advisory to a consumer [S2], and pnpm prints a notice and installs [S10] |
| Not promised | `node10` resolution, `node16` and `node18` resolution for a CommonJS-mode consumer, a CommonJS consumer on TypeScript below 5.9.3, a deep import, and any Node.js below the minimum, even where it happens to work |

Why this one:

- Each part is the narrowest option that holds the contract. A map with one entry makes every public name a reviewed line, and an allowlist makes every shipped file a reviewed line.
- The two ways a file reaches the tarball without being named, a stale `dist` and a test under `src`, are closed in the build, because the allowlist alone cannot see them.
- The private flag costs the template nothing, because the release attaches the tarball and the tarball installs without publishing.

Consequences:

- The skeleton Issue writes the `package.json` fields above and the `exclude` entry of `tsconfig.build.json`. [T2] names no `exclude` among its build settings, so this adds one to it.
- This record amends the build of [T3]. The spike of [T3] already has `"exclude": ["src/**/*.test.ts"]` in `tsconfig.build.json` and a build script that is `tsc -p tsconfig.build.json` alone. This record widens the exclude to the four patterns above and puts the clean step of `dist` in front of `tsc`.
- The clean step runs on Node.js, which every consumer of the template already has, and was run on macOS only. Windows is an accepted gap, listed under not verified.
- The build removes `dist` first, so a build never carries over a file from an earlier one.
- A generated repository stays private until its owner removes the flag. A guard against an accidental publish cannot be a dry run, because `--dry-run` passes on a private package.
- A later Issue that adds a second public entry adds it to `exports` by name, and runs the checks of the spike for it. A pattern is not allowed.
- A tool that rewrites or bundles declarations must accept the `.ts` specifiers that `tsc` emits. The build in [T3] is `tsc`, so none does today.
- The tarball's `package.json` says `"private": true`. A consumer who installs the tarball from a file or an attached release asset is unaffected, as the spike shows.

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| ES modules only | The conditions of [T2] hold | A dual build, with its own spike and a new tarball list |
| One entry in `exports` | An accepted Issue asks for a second public path, or the Not promised row drops `node10` | A second named entry in `exports`, or the legacy `main` and `types` fields beside `exports`, each with a new spike |
| No `main` and no `types` | A tool the template must support ignores `exports` and has no fix within 30 days | Add `main` and `types`, and keep `exports` as the source of truth |
| `tsc` declarations with `.ts` specifiers | A supported TypeScript line, or a tool that reads declarations, fails to resolve them, or a later `tsc` release rewrites them to `.js` | Re-run the TypeScript consumer matrix, then pin the compiler or emit the extension the tools accept |
| Declarations next to the JavaScript | A consumer needs a single declaration file | A bundled file, once the generator supports the pinned compiler without a deprecation, per [T3] |
| Four test patterns in `exclude` | The test tool takes a file name that no pattern matches | Add that pattern to `exclude`, with a fixture and a control in the spike |
| `files` allowlist | A runtime asset outside `dist` must ship | Add that path to the allowlist, with a line in the spike's expected list |
| Private by default | The template's release publishes to the registry | Remove the flag in the release Issue, with a guard against an accidental publish, in a decision record of its own |
| No source maps | A supported consumer needs to step into the TypeScript source | Ship the maps and the source they point at, with a new tarball list |
| Minimum Node.js 26.13.0 | The conditions of [T1] hold | The value that [T1] moves to |

## Sources

All sources were accessed on 2026-12-07.

| Tag | URL | Used for |
|---|---|---|
| T1 | docs/decisions/t1-runtime.md in this repository | Runtime, package manager, consumer minimum, and pinning rules |
| T2 | docs/decisions/t1-typescript.md in this repository | Module system, compiler settings, build configuration, and the consumers it excludes |
| T3 | docs/decisions/t1-toolchain.md in this repository | `tsc` as the build, and the deprecation warning of the declaration generator of `vp pack` |
| S1 | https://nodejs.org/docs/latest/api/packages.html | `exports` hides every path it does not list, `ERR_PACKAGE_PATH_NOT_EXPORTED`, `package.json` needing its own entry, and the `types` condition |
| S2 | https://docs.npmjs.com/cli/v11/configuring-npm/package-json | `files` and the `.gitignore` fallback, the files always included and always ignored, `private`, and `engines` as advisory |
| S3 | https://pnpm.io/cli/pack | The `files` field replaces the root `.npmignore` and `.gitignore` |
| S4 | https://raw.githubusercontent.com/npm/cli/v11.20.0/workspaces/libnpmpublish/lib/publish.js | The `EPRIVATE` check sits in the publish function |
| S5 | https://nodejs.org/docs/latest/api/typescript.html | Node.js refuses to strip types in files under `node_modules` |
| S6 | https://nodejs.org/docs/latest/api/modules.html | `require()` of an ES module, and the top-level await limit |
| S7 | https://www.typescriptlang.org/docs/handbook/declaration-files/publishing.html | `main` and `types` as the documented way to point at declarations |
| S8 | https://raw.githubusercontent.com/npm/cli/v11.20.0/lib/commands/publish.js | A dry run of `npm publish` never calls the publish function. [S4] holds the check that a real publish makes |
| S9 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ | TypeScript 7 no longer supports `moduleResolution` set to `node10` |
| S10 | https://pnpm.io/settings/cli | `engineStrict` is off by default, so an engines mismatch prints a notice and the install continues |
| S11 | https://registry.npmjs.org/typescript, https://registry.npmjs.org/@types/node, https://registry.npmjs.org/pnpm, and https://registry.npmjs.org/node | That each version named below exists |
| S12 | https://vitest.dev/config/include and https://vitest.dev/config/typecheck | The default `include` of Vitest, `**/*.{test,spec}.?(c|m)[jt]s?(x)`, and the default `typecheck.include`, `**/*.{test,spec}-d.?(c|m)[jt]s?(x)`, for version 5.1.2 |
| S13 | https://www.typescriptlang.org/tsconfig/ | `*` in `exclude` matches zero or more characters, excluding directory separators |
| S14 | https://www.typescriptlang.org/docs/handbook/modules/reference.html | `require()` of an ES module under `nodenext` in the type system |

Versions named in this record, each checked with `pnpm view <package>@<version> version` on 2026-12-07: `typescript@7.0.2`, `typescript@6.0.3`, `typescript@5.9.3`, `typescript@5.4.5`, `typescript@5.0.4`, `@types/node@26.6.11`, `vitest@5.1.2`, `npm@11.20.0`, `pnpm@12.26.0`, `pnpm@12.17.0`, `node@26.13.0`, `node@24.23.0`.
