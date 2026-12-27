import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const version = "1.33.1";

// The digests of the release archives, which the release assets list. A release is immutable, so a digest here stays true until a person reviews an upgrade.
const archives: Record<string, { asset: string; sha256: string; binary: string }> = {
  "darwin-arm64": {
    asset: "zizmor-aarch64-apple-darwin.tar.gz",
    sha256: "68516d45723aac36e9c87c47d56e8418009fcb919c6ceb44514d85b9d0c1c011",
    binary: "zizmor",
  },
  "darwin-x64": {
    asset: "zizmor-x86_64-apple-darwin.tar.gz",
    sha256: "8b609d38243c6dd6ddd29bf93d02d886eb507383fe4735b1cde73e66e4de4f29",
    binary: "zizmor",
  },
  "linux-arm64": {
    asset: "zizmor-aarch64-unknown-linux-gnu.tar.gz",
    sha256: "aa487c792a7cbbe86e4f8dccd3b66de33b3b51813c090aaa0842d7ea08a3fc35",
    binary: "zizmor",
  },
  "linux-x64": {
    asset: "zizmor-x86_64-unknown-linux-gnu.tar.gz",
    sha256: "3e6a301c7a820a2501915f5a9de8c0486da82bdec7965f068477538a98743d43",
    binary: "zizmor",
  },
  "win32-x64": {
    asset: "zizmor-x86_64-pc-windows-msvc.zip",
    sha256: "f02ebeedf651da468b4de19d31f0609050af74e11be41dc46d82e355cf44f68b",
    binary: "zizmor.exe",
  },
};

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const sha256Of = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

const readIfPresent = (path: string): Buffer | undefined => {
  try {
    return readFileSync(path);
  } catch {
    return undefined;
  }
};

// Returns an archive whose digest matches, from the cache or the release. The check runs on every call, so a cache that was edited is never run.
const obtainArchive = async (entry: { asset: string; sha256: string }): Promise<string> => {
  const cacheDirectory = join(repositoryRoot, "node_modules", ".cache", `zizmor-${version}`);
  const cached = join(cacheDirectory, entry.asset);
  const kept = readIfPresent(cached);
  if (kept !== undefined && sha256Of(kept) === entry.sha256) {
    return cached;
  }

  const url = `https://github.com/zizmorcore/zizmor/releases/download/v${version}/${entry.asset}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Downloading ${url} failed with status ${response.status}.`);
  }
  const downloaded = new Uint8Array(await response.arrayBuffer());
  const actual = sha256Of(downloaded);
  if (actual !== entry.sha256) {
    throw new Error(`The digest of ${url} is ${actual}, and this script records ${entry.sha256}.`);
  }

  mkdirSync(cacheDirectory, { recursive: true });
  // Written under a name of its own and renamed, so a run that starts meanwhile never reads half an archive.
  const partial = `${cached}.${process.pid}`;
  writeFileSync(partial, downloaded);
  renameSync(partial, cached);
  return cached;
};

const trackedWorkflows = (): string[] => {
  const listed = spawnSync(
    "git",
    ["ls-files", "-z", "--", ".github/workflows", ".github/actions"],
    {
      cwd: repositoryRoot,
      encoding: "utf8",
    },
  );
  if (listed.status !== 0) {
    throw new Error(`git ls-files failed: ${listed.stderr}`);
  }
  return listed.stdout.split("\0").filter((path) => /\.ya?ml$/.test(path));
};

const main = async (): Promise<number> => {
  const entry = archives[`${process.platform}-${process.arch}`];
  if (entry === undefined) {
    throw new Error(
      `No zizmor ${version} archive is recorded for ${process.platform}-${process.arch}.`,
    );
  }
  const archive = await obtainArchive(entry);

  const extracted = mkdtempSync(join(tmpdir(), "zizmor-"));
  try {
    // The tar of Windows is its own bsdtar, and the first tar on PATH may be the GNU one of Git for Windows, which cannot read a zip archive.
    const tar =
      process.platform === "win32"
        ? join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "tar.exe")
        : "tar";
    const unpacked = spawnSync(tar, ["-xf", archive, "-C", extracted], { encoding: "utf8" });
    if (unpacked.status !== 0) {
      throw new Error(`Extracting ${archive} failed: ${unpacked.stderr}`);
    }

    const requested = process.argv.slice(2);
    const inputs = requested.length > 0 ? requested : trackedWorkflows();
    const run = spawnSync(join(extracted, entry.binary), ["--offline", ...inputs], {
      cwd: repositoryRoot,
      stdio: "inherit",
    });
    if (run.error !== undefined) {
      throw run.error;
    }
    return run.status ?? 1;
  } finally {
    rmSync(extracted, { recursive: true, force: true });
  }
};

main().then(
  (status) => {
    process.exitCode = status;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
