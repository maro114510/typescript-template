import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { dummyGithubToken } from "../scripts/dummy-secret.ts";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// Neither the user's nor the system's Git configuration may change a result, for example by signing the commit.
const isolatedGit = { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_SYSTEM: devNull };

const formatted = "export const formatted = 1;\n";
const unformatted = "export const   unformatted=1\n";

function run(command: string, cwd: string) {
  // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
  const result = spawnSync(command, { cwd, encoding: "utf8", shell: true, env: isolatedGit });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function manifestScripts() {
  const manifest = JSON.parse(readFileSync(join(repositoryRoot, "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  };
  return manifest.scripts;
}

// The command the README documents, so the tests install the hook the way a developer who follows the README does.
function documentedInstallCommand() {
  const readme = readFileSync(join(repositoryRoot, "README.md"), "utf8");
  const command = /## Pre-commit hook[\s\S]*?```bash\n(.+)\n```/.exec(readme)?.[1];
  if (command === undefined) {
    throw new Error("README.md documents no install command for the pre-commit hook");
  }
  return command;
}

function installHook(clone: string) {
  expect(run(documentedInstallCommand(), clone).status).toBe(0);
}

describe("the pre-commit hook in a temporary clone", () => {
  let clone: string;

  beforeEach(() => {
    clone = mkdtempSync(join(tmpdir(), "pre-commit-hook-"));
    // The clone takes the hook configuration, the formatter and secret scanner configurations, and the installed tools from this repository, so the test judges the files that the gate and the hook really use.
    mkdirSync(join(clone, "scripts"));
    for (const file of [
      "lefthook.yml",
      ".oxfmtrc.json",
      ".secretlintrc.json",
      "package.json",
      "scripts/secrets.ts",
    ]) {
      copyFileSync(join(repositoryRoot, file), join(clone, file));
    }
    symlinkSync(join(repositoryRoot, "node_modules"), join(clone, "node_modules"), "junction");
    run("git init", clone);
    run("git config user.name hook-test", clone);
    run("git config user.email hook-test@example.com", clone);
  });

  afterEach(() => {
    rmSync(clone, { recursive: true, force: true });
  });

  test("rejects a commit of an unformatted file once the documented command installed it", () => {
    installHook(clone);
    writeFileSync(join(clone, "unformatted.ts"), unformatted);
    run("git add unformatted.ts", clone);

    const commit = run('git commit -m "chore: add an unformatted file"', clone);

    expect(commit.status).toBeGreaterThan(0);
    expect(commit.output).toContain("Format issues found");
    expect(run("git rev-parse --verify HEAD", clone).status).toBeGreaterThan(0);
  }, 60_000);

  test("accepts a commit of a formatted file once the documented command installed it", () => {
    installHook(clone);
    writeFileSync(join(clone, "formatted.ts"), formatted);
    run("git add formatted.ts", clone);

    const commit = run('git commit -m "chore: add a formatted file"', clone);

    expect(commit.status).toBe(0);
    expect(run("git rev-parse --verify HEAD", clone).status).toBe(0);
  }, 60_000);

  test("accepts a commit that stages a file the formatter ignores", () => {
    installHook(clone);
    writeFileSync(join(clone, "notes.md"), "#  Notes\n");
    run("git add notes.md", clone);

    const commit = run('git commit -m "docs: add notes"', clone);

    expect(commit.status).toBe(0);
  }, 60_000);

  test("checks only the staged files, so an unformatted file left unstaged does not block the commit", () => {
    installHook(clone);
    writeFileSync(join(clone, "unstaged.ts"), unformatted);
    writeFileSync(join(clone, "formatted.ts"), formatted);
    run("git add formatted.ts", clone);

    const commit = run('git commit -m "chore: add a formatted file"', clone);

    expect(commit.status).toBe(0);
  }, 60_000);

  test("rejects a commit of a file that holds a GitHub token assembled at test time once the documented command installed the hook", () => {
    installHook(clone);
    writeFileSync(join(clone, "config.txt"), `token = ${dummyGithubToken}\n`);
    run("git add config.txt", clone);

    const commit = run('git commit -m "chore: add a config"', clone);

    expect(commit.status).toBeGreaterThan(0);
    expect(commit.output).toContain("GITHUB_TOKEN");
    expect(run("git rev-parse --verify HEAD", clone).status).toBeGreaterThan(0);
  }, 60_000);

  test("scans only the staged files, so a secret left unstaged does not block the commit", () => {
    installHook(clone);
    writeFileSync(join(clone, "unstaged.txt"), `token = ${dummyGithubToken}\n`);
    writeFileSync(join(clone, "formatted.ts"), formatted);
    run("git add formatted.ts", clone);

    const commit = run('git commit -m "chore: add a formatted file"', clone);

    expect(commit.status).toBe(0);
  }, 60_000);

  test("accepts a commit of a file that holds a GitHub token while the hook is not installed", () => {
    writeFileSync(join(clone, "config.txt"), `token = ${dummyGithubToken}\n`);
    run("git add config.txt", clone);

    const commit = run('git commit -m "chore: add a config"', clone);

    expect(commit.status).toBe(0);
  }, 60_000);

  test("accepts a commit of an unformatted file while the hook is not installed", () => {
    writeFileSync(join(clone, "unformatted.ts"), unformatted);
    run("git add unformatted.ts", clone);

    const commit = run('git commit -m "chore: add an unformatted file"', clone);

    expect(commit.status).toBe(0);
  }, 60_000);
});

test("no script of the package manifest sets core.hooksPath or writes into .git/hooks", () => {
  const installers = Object.entries(manifestScripts()).filter(([, command]) =>
    /hooksPath|\.git\/hooks|lefthook/.test(command),
  );

  expect(installers).toEqual([]);
});

test("no script of the package manifest has a name that pnpm runs by itself on install", () => {
  const automatic = Object.keys(manifestScripts()).filter((name) =>
    /^(pre|post)?(install|prepare)$/.test(name),
  );

  expect(automatic).toEqual([]);
});
