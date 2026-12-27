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
  {
    name: "a package with neither exports nor a command",
    change: { manifest: { exports: undefined } },
    complaint: "needs an exports object or a bin",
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

const packageWithCommands = (commands: Record<string, string>): Required<Change> => {
  const files: Record<string, string> = {};
  const bin: Record<string, string> = {};
  for (const [command, code] of Object.entries(commands)) {
    files[`src/${command}.ts`] = "export {};\n";
    files[`dist/${command}.js`] = code;
    files[`dist/${command}.d.ts`] = "export {};\n";
    bin[command] = `./dist/${command}.js`;
  }
  return { manifest: { bin }, files };
};

// It exits with an error on any other arguments, so a check that leaves out --help fails.
const workingCommand =
  '#!/usr/bin/env node\nprocess.exitCode = process.argv.slice(2).join(" ") === "--help" ? 0 : 9;\n';

test.each([
  {
    name: "has no #! line",
    code: 'console.log("usage");\n',
    complaint: "dist/broken.js, the command broken, must start with a #! line",
  },
  {
    name: "exits with an error",
    code: '#!/usr/bin/env node\nconsole.error("option table is empty");\nprocess.exitCode = 3;\n',
    complaint: "Running broken --help failed with status 3.\noption table is empty",
  },
  {
    name: "does not end",
    code: "#!/usr/bin/env node\nsetInterval(() => {}, 1000);\n",
    complaint: "Running broken --help did not end within 10 seconds",
  },
])(
  "the pack check exits non-zero and reports the cause when the second command of a package $name",
  ({ code, complaint }) => {
    const run = runPackCheckOn(packageWithCommands({ working: workingCommand, broken: code }));

    expect(run.status).toBeGreaterThan(0);
    expect(run.stdout).toContain("The command working ran with --help.");
    expect(`${run.stdout}${run.stderr}`).toContain(complaint);
  },
  slow,
);

const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

test(
  "the pack check leaves no process behind when a command that does not end has started a child",
  async () => {
    const startsEndlessChild = [
      "#!/usr/bin/env node",
      'import { spawn } from "node:child_process";',
      'const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "inherit" });',
      "console.log(`child ${child.pid}`);",
      "",
    ].join("\n");

    const run = runPackCheckOn(packageWithCommands({ endless: startsEndlessChild }));

    expect(run.status).toBeGreaterThan(0);
    const child = Number(/child (\d+)/.exec(run.stderr)?.[1]);
    expect(child).toBeGreaterThan(0);
    // The system reaps a killed process a moment after the signal.
    await expect.poll(() => isRunning(child)).toBe(false);
  },
  slow,
);

const working = packageWithCommands({ working: workingCommand });

test.each([
  { name: "exports and a command", manifest: working.manifest, command: "working" },
  {
    name: "a command and no exports",
    manifest: { ...working.manifest, exports: undefined },
    command: "working",
  },
  {
    name: "a bin string, which names the command after the package",
    manifest: { bin: "./dist/working.js", exports: undefined },
    command: "fixture-lib",
  },
  {
    name: "a bin string and a scoped name, whose scope the command leaves out",
    manifest: { name: "@fixture/scoped", bin: "./dist/working.js", exports: undefined },
    command: "scoped",
  },
])(
  "the pack check exits zero and runs the command of a package with $name",
  ({ manifest, command }) => {
    const run = runPackCheckOn({ manifest, files: working.files });

    expect(run.status).toBe(0);
    expect(run.stdout).toContain(`The command ${command} ran with --help.`);
    expect(run.stdout).toContain("Node.js v24.15.0");
  },
  slow,
);
