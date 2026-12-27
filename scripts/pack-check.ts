import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// The names that Vitest takes as a test, which the build leaves out of dist.
const testFile = /\.(test|spec|test-d|spec-d)\./;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

type Manifest = {
  name: string;
  minimum: string;
  // The range of @types/node the package declares for its consumers.
  nodeTypes: string | undefined;
};

// A devDependencies entry never reaches a consumer, so it declares nothing here.
const declaredNodeTypes = (manifest: Record<string, unknown>): string | undefined => {
  for (const field of ["dependencies", "peerDependencies"]) {
    const declared = manifest[field];
    const range = isRecord(declared) ? declared["@types/node"] : undefined;
    if (typeof range === "string") {
      return range;
    }
  }
  return undefined;
};

const parseManifest = (json: string): Manifest => {
  const manifest: unknown = JSON.parse(json);
  if (!isRecord(manifest)) {
    throw new Error("The packed package.json must be an object.");
  }
  const name = manifest["name"];
  const engines = manifest["engines"];
  const range = isRecord(engines) ? engines["node"] : undefined;
  if (typeof name !== "string" || name === "") {
    throw new Error("package.json needs a name.");
  }
  // The consumer runs on the lowest version the range admits, so only a range of the form >=X.Y.Z names one.
  const minimum = typeof range === "string" ? /^>=(\d+\.\d+\.\d+)$/.exec(range)?.[1] : undefined;
  if (minimum === undefined) {
    throw new Error(
      `engines.node must be a range such as ">=24.15.0", and it is ${String(range)}.`,
    );
  }

  const exports = manifest["exports"];
  if (!isRecord(exports)) {
    throw new Error("The packed package.json needs an exports object.");
  }
  const allowed = [".", "./package.json"];
  const unexpected = Object.keys(exports).filter((path) => !allowed.includes(path));
  if (unexpected.length > 0) {
    throw new Error(
      `The packed package.json exports unexpected subpaths: ${unexpected.join(", ")}.`,
    );
  }
  const missing = allowed.filter((path) => !Object.hasOwn(exports, path));
  if (missing.length > 0) {
    throw new Error(`The packed package.json is missing required exports: ${missing.join(", ")}.`);
  }
  return { name, minimum, nodeTypes: declaredNodeTypes(manifest) };
};

// One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
const runShell = (command: string, cwd: string, env: NodeJS.ProcessEnv = process.env) =>
  spawnSync(command, { cwd, env, encoding: "utf8", shell: true });

const runFile = (file: string, args: string[], cwd: string) =>
  spawnSync(file, args, { cwd, encoding: "utf8" });

const outputOf = (result: SpawnSyncReturns<string>): string => `${result.stdout}${result.stderr}`;

const succeeded = (what: string, result: SpawnSyncReturns<string>): string => {
  if (result.error !== undefined) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${what} failed with status ${result.status}.\n${outputOf(result)}`);
  }
  return result.stdout;
};

// The files the contract allows: the three the package manager adds, and the JavaScript and declarations of every source file that is no test.
const allowedFiles = (packageRoot: string): Set<string> => {
  const allowed = new Set(["package/package.json", "package/README.md", "package/LICENSE"]);
  const sources = readdirSync(join(packageRoot, "src"), { recursive: true, encoding: "utf8" });
  for (const source of sources) {
    if (source.endsWith(".ts") && !source.endsWith(".d.ts") && !testFile.test(source)) {
      const base = source.slice(0, -".ts".length).split(sep).join("/");
      allowed.add(`package/dist/${base}.js`);
      allowed.add(`package/dist/${base}.d.ts`);
    }
  }
  return allowed;
};

const checkTarballFiles = (packageRoot: string, directory: string, tarball: string): void => {
  const listed = succeeded("Listing the tarball", runShell(`tar -tzf "${tarball}"`, directory));
  const held = listed.split(/\r?\n/).filter((path) => path !== "" && !path.endsWith("/"));
  const allowed = allowedFiles(packageRoot);
  const problems = [
    ...held
      .filter((path) => !allowed.has(path))
      .map((path) => `The tarball holds ${path}, which the contract does not allow.`),
    ...[...allowed]
      .filter((path) => !held.includes(path))
      .map((path) => `The tarball lacks ${path}, which the contract requires.`),
  ];
  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }
  console.log(`The tarball holds exactly the ${held.length} files the contract allows.`);
};

const writeConsumer = (
  consumer: string,
  tarball: string,
  { name, minimum, nodeTypes }: Manifest,
): void => {
  mkdirSync(consumer);
  const specifier = JSON.stringify(name);
  const metadata = JSON.stringify(`${name}/package.json`);
  const files: Record<string, string> = {
    // The runtime pin makes pnpm download the minimum into this project, whatever Node.js runs the check.
    "package.json": JSON.stringify({
      name: "consumer",
      version: "0.0.0",
      private: true,
      type: "module",
      dependencies: {
        [name]: `file:${tarball}`,
        // pnpm keeps a dependency of the package out of the consumer's own node_modules, where the compiler looks for the types.
        ...(nodeTypes === undefined ? {} : { "@types/node": nodeTypes }),
      },
      devEngines: { runtime: { name: "node", version: minimum, onFail: "download" } },
    }),
    "import.mjs": [
      `import * as entry from ${specifier};`,
      `import ${metadata} with { type: "json" };`,
      `console.log("import: " + Object.keys(entry).join(", "));`,
      `const deep = ${JSON.stringify(`${name}/dist/index.js`)};`,
      `const code = await import(deep).then(() => "loaded", (error) => error.code);`,
      `if (code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") {`,
      "  throw new Error(`A deep import of ${deep} must throw ERR_PACKAGE_PATH_NOT_EXPORTED, and it gave ${code}.`);",
      "}",
    ].join("\n"),
    "require.cjs": [
      `const entry = require(${specifier});`,
      `console.log("require: " + Object.keys(entry).join(", "));`,
      `require(${metadata});`,
    ].join("\n"),
    // A .mts file is an ES module and a .cts file a CommonJS one under nodenext, so one project holds both kinds of consumer.
    "consumer.mts": `import * as entry from ${specifier};\nexport const keys: string[] = Object.keys(entry);\n`,
    "consumer.cts": `import * as entry from ${specifier};\nexport const keys: string[] = Object.keys(entry);\n`,
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        module: "nodenext",
        target: "es2025",
        types: nodeTypes === undefined ? [] : ["node"],
        strict: true,
        noEmit: true,
        skipLibCheck: false,
      },
      files: ["consumer.mts", "consumer.cts"],
    }),
  };
  for (const [path, content] of Object.entries(files)) {
    writeFileSync(join(consumer, path), content);
  }
};

const checkConsumer = (consumer: string, name: string, minimum: string): void => {
  // The setting is forced because a job that tests the minimum sets it to ignore for its own scripts, which would run this check's consumer on the wrong Node.js.
  const env = { ...process.env, pnpm_config_runtime_on_fail: "download" };
  // A frozen install would fail on a project that has no lockfile yet.
  succeeded("Installing the tarball", runShell("pnpm install --no-frozen-lockfile", consumer, env));

  const node = succeeded(
    "Finding Node.js",
    runShell("pnpm exec node -p process.execPath", consumer, env),
  ).trim();
  const version = succeeded("Reading the Node.js version", runFile(node, ["--version"], consumer));
  if (version.trim() !== `v${minimum}`) {
    throw new Error(
      `The consumer runs on Node.js ${version.trim()}, and the minimum is v${minimum}.`,
    );
  }

  console.log(succeeded("Importing the package", runFile(node, ["import.mjs"], consumer)).trim());
  const required = runFile(node, ["require.cjs"], consumer);
  console.log(succeeded("Requiring the package", required).trim());
  // A warning on stderr is a break of the contract, which promises require() with no flag and no warning.
  if (required.stderr !== "") {
    throw new Error(`Requiring ${name} printed to stderr.\n${required.stderr}`);
  }
  console.log(`The consumer ran on Node.js v${minimum}.`);

  // The compiler is the repository's own, run from here, so that the consumer holds no development tool.
  const tsc = fileURLToPath(new URL("bin/tsc", import.meta.resolve("typescript/package.json")));
  succeeded(
    "Resolving the types",
    runFile(process.execPath, [tsc, "--project", "tsconfig.json"], consumer),
  );
  console.log("The types resolve for an ES module consumer and a CommonJS consumer.");
};

// `--tarball <file>` checks a tarball that is already packed, so that CI checks the very bytes it ships. Without it, the check packs the package itself.
const parseArguments = (args: string[]): { packageRoot: string; packed: string | undefined } => {
  const flag = args.indexOf("--tarball");
  const packed = flag === -1 ? undefined : args[flag + 1];
  if (flag !== -1 && (packed === undefined || packed.startsWith("--"))) {
    throw new Error("--tarball needs the path of a tarball.");
  }
  const rest = flag === -1 ? args : args.filter((_, index) => index !== flag && index !== flag + 1);
  return {
    packageRoot: resolve(rest[0] ?? repositoryRoot),
    packed: packed === undefined ? undefined : resolve(packed),
  };
};

const main = (): void => {
  const { packageRoot, packed } = parseArguments(process.argv.slice(2));
  const directory = mkdtempSync(join(tmpdir(), "pack-check-"));
  try {
    let tarball = "package.tgz";
    if (packed === undefined) {
      succeeded("Packing", runShell(`pnpm pack --out "${join(directory, tarball)}"`, packageRoot));
    } else {
      tarball = packed;
    }
    checkTarballFiles(packageRoot, directory, tarball);
    const manifest = succeeded(
      "Reading the packed package.json",
      runFile("tar", ["-xOzf", tarball, "package/package.json"], directory),
    );
    const parsed = parseManifest(manifest);
    const consumer = join(directory, "consumer");
    writeConsumer(consumer, resolve(directory, tarball), parsed);
    checkConsumer(consumer, parsed.name, parsed.minimum);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
