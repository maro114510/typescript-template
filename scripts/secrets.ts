import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const trackedFiles = (): string[] => {
  const listed = spawnSync("git", ["ls-files", "-z"], { cwd: repositoryRoot, encoding: "utf8" });
  if (listed.status !== 0) {
    throw new Error(`git ls-files failed: ${listed.stderr}`);
  }
  return listed.stdout.split("\0").filter((path) => path !== "");
};

const requested = process.argv.slice(2);
const files = requested.length > 0 ? requested : trackedFiles();
// The entry file of the package runs on the current Node.js, so no .cmd shim of Windows is involved. Resolving it by the package name lets Knip see that the dependency is used.
const secretlint = fileURLToPath(
  new URL("bin/secretlint.js", import.meta.resolve("secretlint/package.json")),
);

const run = spawnSync(
  process.execPath,
  [
    secretlint,
    // The names are literal paths, and a tracked file is scanned even when .gitignore also matches it.
    "--no-glob",
    "--no-gitignore",
    ...files,
  ],
  { cwd: repositoryRoot, stdio: "inherit" },
);
if (run.error !== undefined) {
  throw run.error;
}
process.exitCode = run.status ?? 1;
