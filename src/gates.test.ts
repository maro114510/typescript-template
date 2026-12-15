import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { dummyGithubToken } from "../scripts/dummy-secret.ts";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// One case per gate and fixture. A case names a script of package.json, a fixture under fixtures/, the arguments that point the gate at the fixture, and text the gate prints only when it rejects that fixture.
const cases = [
  {
    gate: "test",
    fixture: "fixtures/test-failing",
    args: (fixture: string) => `--dir ${fixture}`,
    rejection: "a failing assertion fails the test gate",
  },
  {
    gate: "test:types",
    fixture: "fixtures/types-failing",
    // The fixture names its own tsconfig, because the compiler checks only files a tsconfig includes, and Vitest passes a type test file that no tsconfig includes without checking it.
    args: (fixture: string) => `--dir ${fixture} --typecheck.tsconfig ${fixture}/tsconfig.json`,
    rejection: "TypeCheckError",
  },
  {
    gate: "typecheck",
    fixture: "fixtures/typecheck-failing",
    // The fixture names its own tsconfig, because the root one includes only src and the TypeScript files at the root, and the compiler checks only files a tsconfig includes.
    args: (fixture: string) => `-p ${fixture}/tsconfig.json`,
    rejection: "TS2322",
  },
  {
    gate: "format:check",
    fixture: "fixtures/format-failing",
    // The root configuration ignores fixtures/**, and Oxfmt exits 2 on a named file it ignores, so the fixture names a configuration of its own without the pattern. It is not called .oxfmtrc.json, because Oxfmt applies a file of that name to the directory it sits in, and the root gate would then format the fixture.
    args: (fixture: string) => `-c ${fixture}/config.json ${fixture}/misformatted.ts`,
    rejection: "Format issues found",
  },
  // The root configuration ignores fixtures/**, and Oxlint exits 1 with "No files found to lint" on a named file it ignores, so the fixtures name a configuration of their own that extends the root one without inheriting the pattern. It is not called .oxlintrc.json, because Oxlint applies a file of that name to the directory it sits in. The fixtures name a tsconfig of their own, because the type-aware rules need one that includes the file.
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/unhandled-promise.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "no-floating-promises",
  },
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/unsafe-any.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "no-unsafe-assignment",
  },
  // Each dead code fixture is a directory of its own with a package.json, because Knip reads the dependencies from the package.json of the directory it runs in, and the root gate scans only src. The fixture takes the root configuration with -c, a path relative to the fixture directory because Knip resolves it after --directory, so the harness exercises the configuration the gate uses.
  {
    gate: "dead-code",
    fixture: "fixtures/dead-code-failing/unused-dependency",
    args: (fixture: string) => `--directory ${fixture} -c ../../../knip.json`,
    rejection: "Unused dependencies",
  },
  {
    gate: "dead-code",
    fixture: "fixtures/dead-code-failing/unused-export",
    args: (fixture: string) => `--directory ${fixture} -c ../../../knip.json`,
    rejection: "Unused exports",
  },
  {
    gate: "dead-code",
    fixture: "fixtures/dead-code-failing/unused-file",
    args: (fixture: string) => `--directory ${fixture} -c ../../../knip.json`,
    rejection: "Unused files",
  },
  // The gate takes a workflow path as an argument, so a fixture workflow outside .github/workflows reaches it without a configuration of its own.
  {
    gate: "workflows",
    fixture: "fixtures/workflows-failing/unpinned-action.yml",
    args: (fixture: string) => fixture,
    rejection: "unpinned-uses",
  },
  {
    gate: "workflows",
    fixture: "fixtures/workflows-failing/write-all-job.yml",
    args: (fixture: string) => fixture,
    rejection: "uses write-all permissions",
  },
  {
    gate: "workflows",
    fixture: "fixtures/workflows-failing/no-permissions.yml",
    args: (fixture: string) => fixture,
    rejection: "default permissions used due to no permissions: block",
  },
];

test.each(cases)(
  "the $gate gate exits non-zero on the $fixture fixture",
  ({ gate, fixture, args, rejection }) => {
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    const run = spawnSync(`pnpm run ${gate} ${args(fixture)}`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain(rejection);
  },
  60_000,
);

test("the dead-code gate exits zero when only an entry file exports a name no file imports", () => {
  const run = spawnSync(
    "pnpm run dead-code --directory fixtures/dead-code-passing/public-export -c ../../../knip.json",
    { cwd: repositoryRoot, encoding: "utf8", shell: true },
  );

  expect(run.status).toBe(0);
}, 60_000);

// The secret is written to a temporary file at test time and never committed, so the fixture cannot trip push protection.
function runSecretsGateOn(content: string) {
  const directory = mkdtempSync(join(tmpdir(), "secrets-gate-"));
  try {
    const file = join(directory, "fixture.txt");
    writeFileSync(file, content);
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    return spawnSync(`pnpm run secrets "${file}"`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("the secrets gate exits non-zero on a file that holds a GitHub token assembled at test time", () => {
  const run = runSecretsGateOn(`token = ${dummyGithubToken}\n`);

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("GITHUB_TOKEN");
}, 60_000);

test("the secrets gate exits zero on a file that holds no secret", () => {
  const run = runSecretsGateOn("token = not-a-secret\n");

  expect(run.status).toBe(0);
}, 60_000);

test("the workflows gate exits zero on a pinned workflow whose job sets least privilege permissions", () => {
  const run = spawnSync("pnpm run workflows fixtures/workflows-passing/least-privilege.yml", {
    cwd: repositoryRoot,
    encoding: "utf8",
    shell: true,
  });

  expect(run.status).toBe(0);
}, 60_000);

// The recorded data is the JSON that pnpm audit --json printed for a package with known advisories, so the policy is proven without the registry.
function runAuditPolicyOn(auditFile: string) {
  // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
  return spawnSync(`pnpm run audit-policy "${auditFile}"`, {
    cwd: repositoryRoot,
    encoding: "utf8",
    shell: true,
  });
}

test("the audit policy exits non-zero and names the advisory on a recorded advisory at high severity", () => {
  const run = runAuditPolicyOn(join(repositoryRoot, "fixtures/audit-failing/high-advisory.json"));

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("GHSA-35jh-r3h4-6jhm");
}, 60_000);

// The advisory of the high recording with another severity, written to a temporary directory at test time, so the cases differ from the recording in the severity only.
function runAuditPolicyOnSeverity(severity: string) {
  const directory = mkdtempSync(join(tmpdir(), "audit-policy-"));
  try {
    const recorded = JSON.parse(
      readFileSync(join(repositoryRoot, "fixtures/audit-failing/high-advisory.json"), "utf8"),
    ) as { advisories: Record<string, { severity: string }> };
    for (const advisory of Object.values(recorded.advisories)) {
      advisory.severity = severity;
    }
    const file = join(directory, "audit.json");
    writeFileSync(file, JSON.stringify(recorded));
    return runAuditPolicyOn(file);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("the audit policy exits non-zero on a recorded advisory at critical severity", () => {
  const run = runAuditPolicyOnSeverity("critical");

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("GHSA-35jh-r3h4-6jhm");
}, 60_000);

test("the audit policy exits zero on a recorded advisory at moderate severity", () => {
  const run = runAuditPolicyOn(
    join(repositoryRoot, "fixtures/audit-passing/moderate-advisory.json"),
  );

  expect(run.status).toBe(0);
}, 60_000);

test.each(["low", "info"])(
  "the audit policy exits zero on a recorded advisory at %s severity",
  (severity) => {
    const run = runAuditPolicyOnSeverity(severity);

    expect(run.status).toBe(0);
  },
  60_000,
);
