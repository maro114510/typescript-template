import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const releaseIndexUrl = "https://nodejs.org/dist/index.json";

type Version = { major: number; minor: number; patch: number };
type Release = { version: Version; security: boolean };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseJson = (text: string, what: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${what} is not valid JSON.`);
  }
};

const versionOf = (text: string): Version | undefined => {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text);
  return match
    ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) }
    : undefined;
};

const compare = (a: Version, b: Version): number =>
  a.major - b.major || a.minor - b.minor || a.patch - b.patch;

const format = ({ major, minor, patch }: Version): string => `${major}.${minor}.${patch}`;

const releasesOf = (index: unknown): Release[] => {
  if (!Array.isArray(index)) {
    throw new Error("The release index must be a list of releases.");
  }
  return (index as unknown[]).flatMap((entry, position) => {
    const text = isRecord(entry) ? entry["version"] : undefined;
    // The index also lists prereleases, such as v27.0.0-alpha.0.5.0, and no pin moves to one.
    if (typeof text === "string" && /^v\d+\.\d+\.\d+-/.test(text)) {
      return [];
    }
    const version =
      typeof text === "string" && text.startsWith("v") ? versionOf(text.slice(1)) : undefined;
    // Data that cannot be read is no reason to pass: a changed format could otherwise hide a security release.
    if (!isRecord(entry) || version === undefined) {
      throw new Error(`Release ${position + 1} of the release index has no readable version.`);
    }
    const security = entry["security"];
    if (typeof security !== "boolean") {
      throw new Error(`v${format(version)} of the release index has no readable security field.`);
    }
    return [{ version, security }];
  });
};

const pinOf = (manifest: unknown): Version => {
  const engines = isRecord(manifest) ? manifest["devEngines"] : undefined;
  const runtime = isRecord(engines) ? engines["runtime"] : undefined;
  const text = isRecord(runtime) ? runtime["version"] : undefined;
  const pin = typeof text === "string" ? versionOf(text) : undefined;
  if (pin === undefined) {
    throw new Error("devEngines.runtime in package.json must pin one exact Node.js version.");
  }
  return pin;
};

const readReleaseIndex = async (file: string | undefined): Promise<string> => {
  if (file !== undefined) {
    return readFileSync(file, "utf8");
  }
  try {
    const response = await fetch(releaseIndexUrl);
    if (!response.ok) {
      throw new Error(`status ${response.status}`);
    }
    return await response.text();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`The release index cannot be read: ${reason}`, { cause: error });
  }
};

const main = async (): Promise<number> => {
  const manifestFile =
    process.argv[3] ?? fileURLToPath(new URL("../package.json", import.meta.url));
  const pin = pinOf(parseJson(readFileSync(manifestFile, "utf8"), "The package.json"));
  const releases = releasesOf(
    parseJson(await readReleaseIndex(process.argv[2]), "The release index"),
  );
  const line = releases
    .filter((release) => release.version.major === pin.major)
    .toSorted((a, b) => compare(b.version, a.version));
  const newest = line[0];
  // An index that lacks the pin is incomplete, so it cannot show that no security release is newer.
  if (newest === undefined || !line.some((release) => compare(release.version, pin) === 0)) {
    throw new Error(`The release index does not hold the pinned Node.js ${format(pin)}.`);
  }

  const fix = line.find((release) => release.security && compare(release.version, pin) > 0);
  if (fix === undefined) {
    console.log(`not blocking: Node.js ${format(pin)} has no newer security release in its line`);
    return 0;
  }
  console.error(
    `The pinned Node.js ${format(pin)} is older than the security release ${format(fix.version)}. Move devEngines.runtime in package.json to that release or a newer one. The newest release of the line is ${format(newest.version)}.`,
  );
  return 1;
};

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
