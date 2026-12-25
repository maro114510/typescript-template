import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const sourceFiles = (): string[] =>
  readdirSync(join(repositoryRoot, "src"), { recursive: true, encoding: "utf8" })
    .filter((path) => /\.([cm]?ts|tsx)$/.test(path))
    .map((path) => join("src", path));

// Returns why Node.js rejects the file, or undefined when it accepts it.
const rejectionOf = (file: string): string | undefined => {
  let stripped: string;
  try {
    stripped = stripTypeScriptTypes(readFileSync(join(repositoryRoot, file), "utf8"));
  } catch (error) {
    return String(error);
  }
  // Stripping alone accepts a decorator, and node --check on the TypeScript file itself accepts one when the file has an import, so the check reads the stripped output as an ES module.
  const run = spawnSync(process.execPath, ["--check", "--input-type=module", "-"], {
    encoding: "utf8",
    input: stripped,
  });
  if (run.error !== undefined) {
    throw run.error;
  }
  return run.status === 0 ? undefined : run.stderr;
};

const requested = process.argv.slice(2);
for (const file of requested.length > 0 ? requested : sourceFiles()) {
  const rejection = rejectionOf(file);
  if (rejection !== undefined) {
    console.error(`Node.js rejects ${file} after type stripping.\n${rejection}`);
    process.exitCode = 1;
  }
}
