import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const passingManifest = {
  name: "fixture-lib",
  version: "0.0.0",
  private: true,
  type: "module",
  engines: { node: ">=24.15.0" },
  files: ["dist"],
  exports: {
    ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    "./package.json": "./package.json",
  },
};

// The files of a built package. src holds a test and a type test that no build emits, so the check must not expect them in dist.
const passingFiles: Record<string, string> = {
  "README.md": "# fixture-lib\n",
  LICENSE: "MIT\n",
  "src/index.ts": 'export const greeting = "Hello";\n',
  "src/index.test.ts": "export {};\n",
  "src/index.test-d.ts": "export {};\n",
  "src/nested/helper.ts": "export const helper = true;\n",
  "dist/index.js": 'export const greeting = "Hello";\n',
  "dist/index.d.ts": 'export declare const greeting = "Hello";\n',
  "dist/nested/helper.js": "export const helper = true;\n",
  "dist/nested/helper.d.ts": "export declare const helper = true;\n",
};

type Change = {
  manifest?: Record<string, unknown>;
  // A path mapped to null is left out of the package.
  files?: Record<string, string | null>;
};

// The package is written to a temporary directory at test time, because git ignores dist and no build has run when the tests run.
function runPackCheckOn({ manifest = {}, files = {} }: Change) {
  const directory = mkdtempSync(join(tmpdir(), "pack-check-"));
  try {
    const written: Record<string, string> = {
      "package.json": JSON.stringify({ ...passingManifest, ...manifest }),
    };
    for (const [path, content] of Object.entries({ ...passingFiles, ...files })) {
      if (content !== null) {
        written[path] = content;
      }
    }
    for (const [path, content] of Object.entries(written)) {
      mkdirSync(dirname(join(directory, path)), { recursive: true });
      writeFileSync(join(directory, path), content);
    }
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    return spawnSync(`pnpm run pack:check "${directory}"`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const writePackage = (directory: string, files: Record<string, string | null>): void => {
  const written: Record<string, string> = { "package.json": JSON.stringify(passingManifest) };
  for (const [path, content] of Object.entries({ ...passingFiles, ...files })) {
    if (content !== null) {
      written[path] = content;
    }
  }
  for (const [path, content] of Object.entries(written)) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), content);
  }
};

// The tarball is packed from a package that lacks a declaration file. The package is then completed, so that a check which packed again from the tree would pass.
function runPackCheckOnPackedTarball(lacking: Record<string, string | null>) {
  const directory = mkdtempSync(join(tmpdir(), "pack-check-"));
  try {
    writePackage(directory, lacking);
    const packed = join(directory, "packed.tgz");
    const packing = spawnSync(`pnpm pack --out "${packed}"`, {
      cwd: directory,
      encoding: "utf8",
      shell: true,
    });
    expect(packing.status).toBe(0);
    writePackage(directory, {});
    return spawnSync(`pnpm run pack:check --tarball "${packed}" "${directory}"`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

// The first run downloads Node.js 24.15.0, and every later run installs a tarball.
const slow = 240_000;

test(
  "the pack check exits zero and names the consumer minimum on a package that holds exactly its allowed files",
  () => {
    const run = runPackCheckOn({});

    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Node.js v24.15.0");
  },
  slow,
);

test.each([
  {
    name: "a source file that files ships next to dist",
    change: { manifest: { files: ["dist", "src"] } },
    complaint: "package/src/index.ts",
  },
  {
    name: "a note that sits in dist",
    change: { files: { "dist/notes.md": "notes\n" } },
    complaint: "package/dist/notes.md",
  },
  {
    name: "a test that the build emitted into dist",
    change: { files: { "dist/index.test.js": "export {};\n" } },
    complaint: "package/dist/index.test.js",
  },
  {
    name: "a source map that sits in dist",
    change: { files: { "dist/index.js.map": "{}\n" } },
    complaint: "package/dist/index.js.map",
  },
  {
    name: "a declaration file that dist lacks",
    change: { files: { "dist/index.d.ts": null } },
    complaint: "package/dist/index.d.ts",
  },
  {
    name: "a README that the package lacks",
    change: { files: { "README.md": null } },
    complaint: "package/README.md",
  },
  {
    name: "an engines range that names no minimum version",
    change: { manifest: { engines: { node: "24" } } },
    complaint: "engines.node",
  },
  {
    name: "a map that exports every file of dist",
    change: {
      manifest: { exports: { ...passingManifest.exports, "./dist/*": "./dist/*" } },
    },
    complaint: "./dist/*",
  },
  {
    name: "an alias added to the exports map only when packed",
    change: {
      manifest: {
        publishConfig: { exports: { ...passingManifest.exports, "./alias": "./dist/index.js" } },
      },
    },
    complaint: "./alias",
  },
  {
    name: "a map that leaves out package.json",
    change: {
      manifest: { exports: { ".": passingManifest.exports["."] } },
    },
    complaint: "./package.json",
  },
])(
  "the pack check exits non-zero and reports the contract violation on $name",
  ({ change, complaint }) => {
    const run = runPackCheckOn(change);

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain(complaint);
  },
  slow,
);

test.each([
  {
    name: "an entry that throws when imported",
    change: { files: { "dist/index.js": 'throw new Error("entry failed");\n' } },
    complaint: "entry failed",
  },
  {
    name: "an entry that uses top-level await, so require() cannot load it",
    change: {
      files: { "dist/index.js": 'await Promise.resolve();\nexport const greeting = "Hello";\n' },
    },
    complaint: "ERR_REQUIRE_ASYNC_MODULE",
  },
  {
    name: "a require-only metadata export",
    change: {
      manifest: {
        exports: {
          ...passingManifest.exports,
          "./package.json": { require: "./package.json" },
        },
      },
    },
    complaint: "ERR_PACKAGE_PATH_NOT_EXPORTED",
  },
  {
    name: "a declaration file that imports a module nobody ships",
    change: {
      files: {
        "dist/index.d.ts":
          'import type { Gone } from "./gone.ts";\nexport declare const greeting: Gone;\n',
      },
    },
    complaint: "TS2307",
  },
])(
  "the pack check exits non-zero and reports the consumer failure on $name",
  ({ change, complaint }) => {
    const run = runPackCheckOn(change);

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain(complaint);
  },
  slow,
);

// The build leaves no reference to the types in the declaration, so a consumer sees Buffer only when it loads @types/node.
const exposingBuffer = {
  "dist/index.js": 'export const greeting = Buffer.from("Hello");\n',
  "dist/index.d.ts": "export declare const greeting: Buffer;\n",
};

test.each(["dependencies", "peerDependencies"])(
  "the pack check exits zero on a library that exposes Buffer and declares @types/node in %s",
  (field) => {
    const run = runPackCheckOn({
      manifest: { [field]: { "@types/node": "^24.0.0" } },
      files: exposingBuffer,
    });

    expect(`${run.stdout}${run.stderr}`).not.toContain("TS2591");
    expect(run.status).toBe(0);
  },
  slow,
);

test.each([
  { name: "declares no @types/node", manifest: {} },
  {
    name: "declares @types/node only in devDependencies",
    manifest: { devDependencies: { "@types/node": "^24.0.0" } },
  },
])(
  "the pack check exits non-zero on a library that exposes Buffer and $name",
  ({ manifest }) => {
    const run = runPackCheckOn({ manifest, files: exposingBuffer });

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain("TS2591");
  },
  slow,
);

test(
  "the pack check exits zero on a packed tarball that holds exactly its allowed files",
  () => {
    const run = runPackCheckOnPackedTarball({});

    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Node.js v24.15.0");
  },
  slow,
);

test(
  "the pack check exits non-zero on a packed tarball that lacks a declaration file, even when the tree holds it",
  () => {
    const run = runPackCheckOnPackedTarball({ "dist/index.d.ts": null });

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain("package/dist/index.d.ts");
  },
  slow,
);
