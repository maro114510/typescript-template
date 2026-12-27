import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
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
    gate: "typecheck",
    fixture: "fixtures/typecheck-failing",
    // The fixture names its own tsconfig, because the root one includes only src and the TypeScript files at the root, and the compiler checks only files a tsconfig includes.
    args: (fixture: string) => `-p ${fixture}/tsconfig.json`,
    rejection: "TS2322",
  },
  {
    gate: "typecheck",
    fixture: "fixtures/types-failing",
    args: (fixture: string) => `-p ${fixture}/tsconfig.json`,
    rejection: "TS2344",
  },
  // One fixture has an import and one has none, because node --check accepts a decorator in a TypeScript file with an import and rejects it in one without.
  {
    gate: "strip-types",
    fixture: "fixtures/strip-types-failing/with-import.ts",
    args: (fixture: string) => fixture,
    rejection: "SyntaxError: Invalid or unexpected token",
  },
  {
    gate: "strip-types",
    fixture: "fixtures/strip-types-failing/without-import.ts",
    args: (fixture: string) => fixture,
    rejection: "SyntaxError: Invalid or unexpected token",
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
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/unawaited-return.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "return-await",
  },
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/object-in-string.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "no-base-to-string",
  },
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/sort-without-compare.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "require-array-sort-compare",
  },
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/lost-precision.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "no-loss-of-precision",
  },
  {
    gate: "lint",
    fixture: "fixtures/lint-failing/ts-ignore.ts",
    args: (fixture: string) => `-c fixtures/lint-failing/config.json ${fixture}`,
    rejection: "ban-ts-comment",
  },
  // Each dead code fixture is a directory of its own with a package.json, because Knip reads the dependencies from the package.json of the directory it runs in, and the root gate leaves out fixtures. The fixture takes the root configuration with -c, a path relative to the fixture directory because Knip resolves it after --directory, so the harness exercises the configuration the gate uses.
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
  {
    gate: "dead-code",
    fixture: "fixtures/dead-code-failing/unused-test",
    args: (fixture: string) => `--directory ${fixture} -c ../../../knip.json`,
    rejection: "tests/index.test.ts",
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

test.each(["await-outside-try.ts", "expect-error-with-reason.ts"])(
  "the lint gate exits zero on the fixtures/lint-passing/%s fixture",
  (file) => {
    const run = spawnSync(
      `pnpm run lint -c fixtures/lint-failing/config.json fixtures/lint-passing/${file}`,
      { cwd: repositoryRoot, encoding: "utf8", shell: true },
    );

    expect(run.status).toBe(0);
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

// The fixture is the root of the nested run, so the src patterns of the repository's own configuration select the fixture's files. The configuration path is relative to that root, and --dir is needed because Vitest resolves the configured dir against the working directory, which would run this file again.
// The report goes to a temporary directory, because this harness runs inside the coverage gate and both runs would otherwise share one report directory. --no-cache keeps Vitest from writing a node_modules directory into the fixture.
test("the coverage gate exits non-zero and rejects each of the four metrics below 100 on a source file that no test imports", () => {
  // The other file of the fixture is fully covered, so only the file that no test imports can miss a threshold.
  const fixture = "fixtures/coverage-failing";
  const reportsDirectory = mkdtempSync(join(tmpdir(), "coverage-gate-"));
  try {
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    const run = spawnSync(
      `pnpm run coverage --root ${fixture} --dir ${fixture} --config ../../vitest.config.js --no-cache --coverage.reportsDirectory "${reportsDirectory}"`,
      { cwd: repositoryRoot, encoding: "utf8", shell: true },
    );

    expect(run.status).toBeGreaterThan(0);
    const output = `${run.stdout}${run.stderr}`;
    expect(output).toMatch(/Coverage for statements .* does not meet global threshold \(100%\)/);
    expect(output).toMatch(/Coverage for branches .* does not meet global threshold \(100%\)/);
    expect(output).toMatch(/Coverage for functions .* does not meet global threshold \(100%\)/);
    expect(output).toMatch(/Coverage for lines .* does not meet global threshold \(100%\)/);
  } finally {
    rmSync(reportsDirectory, { recursive: true, force: true });
  }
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

// The gate runs without an argument in a temporary repository, because only then does it choose the files itself. The installed modules are linked, so the run shares the cached zizmor archive.
test("the workflows gate exits non-zero on a tracked composite action that uses an unpinned action", () => {
  const repository = mkdtempSync(join(tmpdir(), "workflows-gate-"));
  try {
    for (const [source, target] of [
      ["scripts/workflows.ts", "scripts"],
      ["fixtures/workflows-passing/least-privilege.yml", ".github/workflows"],
      ["fixtures/workflows-failing/composite-action/action.yml", ".github/actions/sample"],
    ] as const) {
      mkdirSync(join(repository, target), { recursive: true });
      copyFileSync(join(repositoryRoot, source), join(repository, target, basename(source)));
    }
    symlinkSync(join(repositoryRoot, "node_modules"), join(repository, "node_modules"), "junction");
    spawnSync("git", ["init"], { cwd: repository });
    spawnSync("git", ["add", ".github"], { cwd: repository });

    const run = spawnSync(process.execPath, ["scripts/workflows.ts"], {
      cwd: repository,
      encoding: "utf8",
    });

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain("unpinned-uses");
  } finally {
    rmSync(repository, { recursive: true, force: true });
  }
}, 60_000);

const highAdvisory = join(repositoryRoot, "fixtures/audit-failing/high-advisory.json");
const moderateAdvisory = join(repositoryRoot, "fixtures/audit-passing/moderate-advisory.json");

// The recorded data is the JSON that pnpm audit --json printed for a package with known advisories, so the policy is proven without the registry.
function runAuditPolicyOn(auditFile: string, exceptions: unknown = []) {
  const directory = mkdtempSync(join(tmpdir(), "audit-exceptions-"));
  try {
    const exceptionsFile = join(directory, "audit-exceptions.json");
    writeFileSync(exceptionsFile, JSON.stringify(exceptions));
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    return spawnSync(`pnpm run audit-policy "${auditFile}" "${exceptionsFile}"`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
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

test("the audit policy prints a recorded advisory at moderate severity with its package and does not fail", () => {
  const run = runAuditPolicyOn(moderateAdvisory);

  expect(run.status).toBe(0);
  expect(run.stdout).toContain("GHSA-29mw-wpgm-hmr9 moderate lodash");
}, 60_000);

test.each(["low", "info"])(
  "the audit policy exits zero on a recorded advisory at %s severity",
  (severity) => {
    const run = runAuditPolicyOnSeverity(severity);

    expect(run.status).toBe(0);
  },
  60_000,
);

test("the audit policy exits non-zero on a recorded advisory with an unsupported severity", () => {
  const run = runAuditPolicyOnSeverity("HIGH");

  expect(run.status).toBeGreaterThan(0);
  expect(run.stderr).toContain('unsupported severity: "HIGH"');
}, 60_000);

const exceptionFor = (id: string, until: string) => ({ id, reason: "no fixed version yet", until });

test("the audit policy exits zero on a high advisory that an exception covers until a future date", () => {
  const run = runAuditPolicyOn(highAdvisory, [exceptionFor("GHSA-35jh-r3h4-6jhm", "2999-12-31")]);

  expect(run.status).toBe(0);
}, 60_000);

test("the audit policy exits non-zero on a high advisory whose exception expired", () => {
  const run = runAuditPolicyOn(highAdvisory, [exceptionFor("GHSA-35jh-r3h4-6jhm", "2000-01-01")]);

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("GHSA-35jh-r3h4-6jhm");
}, 60_000);

test("the audit policy exits non-zero on a high advisory that an exception for another advisory covers", () => {
  const run = runAuditPolicyOn(highAdvisory, [exceptionFor("GHSA-29mw-wpgm-hmr9", "2999-12-31")]);

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("GHSA-35jh-r3h4-6jhm");
}, 60_000);

// The audit data is below the blocking severity, so a non-zero exit comes from the exceptions alone.
test.each([
  {
    name: "an exception without a reason",
    exceptions: [{ id: "GHSA-35jh-r3h4-6jhm", until: "2999-12-31" }],
    complaint: "reason",
  },
  {
    name: "an exception with an empty reason",
    exceptions: [{ id: "GHSA-35jh-r3h4-6jhm", reason: "", until: "2999-12-31" }],
    complaint: "reason",
  },
  {
    name: "an exception with an unreadable date",
    exceptions: [exceptionFor("GHSA-35jh-r3h4-6jhm", "next month")],
    complaint: "until",
  },
  {
    name: "an exception with a date that does not exist",
    exceptions: [exceptionFor("GHSA-35jh-r3h4-6jhm", "2999-02-30")],
    complaint: "until",
  },
  {
    name: "an exception without an advisory id",
    exceptions: [{ reason: "no fixed version yet", until: "2999-12-31" }],
    complaint: "needs an id",
  },
  {
    name: "exceptions that are not a list",
    exceptions: { id: "GHSA-35jh-r3h4-6jhm" },
    complaint: "list",
  },
])(
  "the audit policy exits non-zero on $name",
  ({ exceptions, complaint }) => {
    const run = runAuditPolicyOn(moderateAdvisory, exceptions);

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain(complaint);
  },
  60_000,
);

test("the audit policy exits zero on a high advisory whose exception ends today", () => {
  // The date of the day the case runs, in UTC, which is the zone that the policy reads a date in.
  const today = new Date().toISOString().slice(0, 10);
  const run = runAuditPolicyOn(highAdvisory, [exceptionFor("GHSA-35jh-r3h4-6jhm", today)]);

  expect(run.status).toBe(0);
}, 60_000);

function runAuditPolicyOnContent(content: string) {
  const directory = mkdtempSync(join(tmpdir(), "audit-policy-"));
  try {
    const file = join(directory, "audit.json");
    writeFileSync(file, content);
    return runAuditPolicyOn(file);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("the audit policy exits zero on audit data with no advisories", () => {
  const run = runAuditPolicyOnContent('{"advisories":{}}');

  expect(run.status).toBe(0);
}, 60_000);

// An audit that failed must never read as a clean one, because a pass would hide every advisory.
test.each([
  {
    name: "text that is not JSON",
    content: "ERR_PNPM_AUDIT_BAD_RESPONSE",
    complaint: "The audit data is not valid JSON",
  },
  {
    name: "an error answer with no advisories",
    content: '{"error":{"code":"ERR_PNPM_AUDIT_BAD_RESPONSE","message":"Failed to request"}}',
    complaint: "ERR_PNPM_AUDIT_BAD_RESPONSE",
  },
  {
    name: "an advisory without a severity",
    content:
      '{"advisories":{"1":{"github_advisory_id":"GHSA-35jh-r3h4-6jhm","module_name":"lodash"}}}',
    complaint: "severity",
  },
])(
  "the audit policy exits non-zero on $name",
  ({ content, complaint }) => {
    const run = runAuditPolicyOnContent(content);

    expect(run.status).toBeGreaterThan(0);
    expect(`${run.stdout}${run.stderr}`).toContain(complaint);
  },
  60_000,
);

test("the audit policy prints an informational advisory from the registry and exits zero", async () => {
  const id = "GHSA-2222-2222-2222";
  await using registry = createServer((request, response) => {
    request.resume();
    response.setHeader("Content-Type", "application/json");
    response.end(
      JSON.stringify({
        oxfmt: [
          {
            id: 1,
            name: "oxfmt",
            url: `https://github.com/advisories/${id}`,
            severity: "info",
            vulnerable_versions: "*",
            title: "Test advisory",
          },
        ],
      }),
    );
  });
  registry.listen(0, "127.0.0.1");
  await once(registry, "listening");
  const address = registry.address();
  assert(address && typeof address !== "string");

  const { stdout } = await promisify(execFile)(process.execPath, ["scripts/audit-policy.ts"], {
    cwd: repositoryRoot,
    timeout: 30_000,
    env: {
      ...process.env,
      pnpm_config_registry: `http://127.0.0.1:${address.port}/`,
      pnpm_config_fetch_retries: "0",
    },
  });

  expect(stdout).toContain(`not blocking: ${id} info oxfmt`);
}, 60_000);

test("the audit policy exits non-zero when the registry cannot be reached", () => {
  // No file is given, so the policy runs the audit itself, against a registry nothing listens on.
  const run = spawnSync(`"${process.execPath}" scripts/audit-policy.ts`, {
    cwd: repositoryRoot,
    encoding: "utf8",
    shell: true,
    // No retry, because pnpm retries a refused connection for a minute.
    env: {
      ...process.env,
      pnpm_config_registry: "http://127.0.0.1:9/",
      pnpm_config_fetch_retries: "0",
    },
  });

  expect(run.status).toBeGreaterThan(0);
  expect(`${run.stdout}${run.stderr}`).toContain("ERR_PNPM_AUDIT_BAD_RESPONSE");
}, 60_000);
