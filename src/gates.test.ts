import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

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
