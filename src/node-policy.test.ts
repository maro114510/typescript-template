import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

// Entries that https://nodejs.org/dist/index.json held on 2026-12-27, so the policy is proven without the network.
const recordedIndex = readFileSync(join(repositoryRoot, "fixtures/node-policy/index.json"), "utf8");

const manifestPinning = (version: string) => ({
  devEngines: { runtime: { name: "node", version, onFail: "download" } },
});

function runNodePolicyOn(manifest: unknown, index = recordedIndex) {
  const directory = mkdtempSync(join(tmpdir(), "node-policy-"));
  try {
    const indexFile = join(directory, "index.json");
    const manifestFile = join(directory, "package.json");
    writeFileSync(indexFile, index);
    writeFileSync(manifestFile, JSON.stringify(manifest));
    // One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
    return spawnSync(`pnpm run node-policy "${indexFile}" "${manifestFile}"`, {
      cwd: repositoryRoot,
      encoding: "utf8",
      shell: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

// 26.9.0 comes after 26.15.0 when versions are compared as text.
test.each(["26.14.0", "26.9.0"])(
  "the node policy exits non-zero and names the pin and the newer releases when %s is pinned",
  (pin) => {
    const run = runNodePolicyOn(manifestPinning(pin));

    expect(run.status).toBeGreaterThan(0);
    expect(run.stderr).toContain(
      `The pinned Node.js ${pin} is older than the security release 26.15.0`,
    );
    expect(run.stderr).toContain("The newest release of the line is 26.15.1");
  },
  60_000,
);

test.each([
  { name: "a release newer than every security release of its line", pin: "26.15.1" },
  { name: "the newest security release of its line", pin: "26.15.0" },
  { name: "a line whose only newer security releases are of another line", pin: "24.24.0" },
])(
  "the node policy exits zero and names the pin on $name",
  ({ pin }) => {
    const run = runNodePolicyOn(manifestPinning(pin));

    expect(run.status).toBe(0);
    expect(run.stdout).toContain(`not blocking: Node.js ${pin}`);
  },
  60_000,
);

// A list that cannot be read must never read as one without a security release.
test.each([
  { name: "text that is not JSON", index: "<html>", complaint: "not valid JSON" },
  { name: "an object in place of the list", index: "{}", complaint: "must be a list" },
  { name: "an empty list", index: "[]", complaint: "does not hold the pinned Node.js 26.15.1" },
  {
    name: "a list without the pinned version",
    index: '[{"version":"v26.14.0","security":false}]',
    complaint: "does not hold the pinned Node.js 26.15.1",
  },
  {
    name: "an entry that is not an object",
    index: '[{"version":"v26.15.1","security":false},null]',
    complaint: "Release 2 of the release index has no readable version",
  },
  {
    name: "an entry with an unreadable version",
    index: '[{"version":"v26.15.1","security":false},{"version":"26.16","security":true}]',
    complaint: "Release 2 of the release index has no readable version",
  },
  {
    name: "an entry without the security field",
    index: '[{"version":"v26.15.1","security":false},{"version":"v26.16.0"}]',
    complaint: "v26.16.0 of the release index has no readable security field",
  },
])(
  "the node policy exits non-zero on a release index that is $name",
  ({ index, complaint }) => {
    const run = runNodePolicyOn(manifestPinning("26.15.1"), index);

    expect(run.status).toBeGreaterThan(0);
    expect(run.stderr).toContain(complaint);
  },
  60_000,
);

test.each([
  { name: "no pin", manifest: {} },
  { name: "a range in place of a version", manifest: manifestPinning("^26.14.0") },
])(
  "the node policy exits non-zero on a package.json with $name",
  ({ manifest }) => {
    const run = runNodePolicyOn(manifest);

    expect(run.status).toBeGreaterThan(0);
    expect(run.stderr).toContain("devEngines.runtime in package.json must pin");
  },
  60_000,
);

// Runs the policy without arguments, the way the workflow does, with fetch answering in place of nodejs.org.
function runNodePolicyWithFetch(fetchSource: string) {
  const preload = `globalThis.fetch = ${fetchSource};`;
  return spawnSync(
    process.execPath,
    ["--import", `data:text/javascript,${encodeURIComponent(preload)}`, "scripts/node-policy.ts"],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
}

const packageManifest = JSON.parse(
  readFileSync(join(repositoryRoot, "package.json"), "utf8"),
) as ReturnType<typeof manifestPinning>;
const repositoryPin = packageManifest.devEngines.runtime.version;
const indexOfRepositoryPin = JSON.stringify([{ version: `v${repositoryPin}`, security: false }]);

test("the node policy without arguments compares the pin of this repository with the index of nodejs.org", () => {
  const run = runNodePolicyWithFetch(
    `async (url) => new Response(String(url) === "https://nodejs.org/dist/index.json" ? ${JSON.stringify(indexOfRepositoryPin)} : "")`,
  );

  expect(run.stderr).toBe("");
  expect(run.stdout).toContain(`not blocking: Node.js ${repositoryPin}`);
  expect(run.status).toBe(0);
}, 60_000);

test("the node policy exits non-zero when nodejs.org answers with an error status", () => {
  // The body is a readable index, so only the status can fail the run.
  const run = runNodePolicyWithFetch(
    `async () => new Response(${JSON.stringify(indexOfRepositoryPin)}, { status: 503 })`,
  );

  expect(run.status).toBeGreaterThan(0);
  expect(run.stderr).toContain("The release index cannot be read: status 503");
}, 60_000);

test("the node policy exits non-zero when nodejs.org cannot be reached", () => {
  const run = runNodePolicyWithFetch('async () => { throw new TypeError("fetch failed"); }');

  expect(run.status).toBeGreaterThan(0);
  expect(run.stderr).toContain("The release index cannot be read: fetch failed");
}, 60_000);
