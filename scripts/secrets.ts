import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// The command line of Windows is limited to about 32 thousand characters, so a long list of tracked files goes to secretlint in several runs.
const filesPerRun = 200;

const trackedFiles = (): string[] => {
  const listed = spawnSync("git", ["ls-files", "-z"], { cwd: repositoryRoot, encoding: "utf8" });
  if (listed.status !== 0) {
    throw new Error(`git ls-files failed: ${listed.stderr}`);
  }
  return listed.stdout.split("\0").filter((path) => path !== "");
};

const main = (): number => {
  const requested = process.argv.slice(2);
  const files = requested.length > 0 ? requested : trackedFiles();
  // The entry file of the package runs on the current Node.js, so no .cmd shim of Windows is involved. Resolving it by the package name lets Knip see that the dependency is used.
  const secretlint = fileURLToPath(
    new URL("bin/secretlint.js", import.meta.resolve("secretlint/package.json")),
  );

  let status = 0;
  for (let start = 0; start < files.length; start += filesPerRun) {
    const run = spawnSync(
      process.execPath,
      [
        secretlint,
        "--no-terminalLink",
        // The names are literal paths, and a tracked file is scanned even when .gitignore also matches it.
        "--no-glob",
        "--no-gitignore",
        ...files.slice(start, start + filesPerRun),
      ],
      { cwd: repositoryRoot, stdio: "inherit" },
    );
    if (run.error !== undefined) {
      throw run.error;
    }
    status = Math.max(status, run.status ?? 1);
  }
  return status;
};

try {
  process.exitCode = main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
