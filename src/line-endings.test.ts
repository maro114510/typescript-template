import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// Neither the user's nor the system's Git configuration may change a result, for example by naming an attributes file of its own.
const isolatedGit = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_SYSTEM: devNull };

function git(...args: string[]) {
  const run = spawnSync("git", args, { encoding: "utf8", env: isolatedGit });
  expect(run.status, run.stderr).toBe(0);
  return run.stdout;
}

test("a clone with core.autocrlf=true checks out no tracked file with CRLF", () => {
  const directory = mkdtempSync(join(tmpdir(), "line-endings-"));
  try {
    const clone = join(directory, "clone");
    git("clone", "--quiet", "-c", "core.autocrlf=true", repositoryRoot, clone);

    const files = git("-C", clone, "ls-files", "--eol").trimEnd().split("\n");

    // w/mixed marks a file that holds both CRLF and LF.
    expect(files.filter((file) => /\sw\/(crlf|mixed)\s/.test(file))).toEqual([]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 60_000);
