import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const blockingSeverities = ["high", "critical"];
const auditSeverities = ["info", "low", "moderate", ...blockingSeverities];

type Advisory = { id: string; severity: string; module: string };
type Exception = { id: string; until: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// A date written as year-month-day that names a real day, so 2999-02-30 is not read as March.
const isCalendarDate = (value: string): boolean => {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value)
  );
};

const parseJson = (text: string, what: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${what} is not valid JSON.`);
  }
};

const advisoriesOf = (audit: unknown): Advisory[] => {
  const advisories = isRecord(audit) ? audit["advisories"] : undefined;
  if (!isRecord(advisories)) {
    // A failed audit prints an error object in place of advisories, and its code says why.
    const error = isRecord(audit) ? JSON.stringify(audit["error"]) : undefined;
    throw new Error(`The audit data has no advisories, so the audit did not run. ${error ?? ""}`);
  }
  return Object.values(advisories).map((advisory) => {
    const field = (name: string): string => {
      const value = isRecord(advisory) ? advisory[name] : undefined;
      // Data that cannot be read is no reason to pass: a changed format could otherwise hide a high advisory.
      if (typeof value !== "string" || value === "") {
        throw new Error(`An advisory of the audit data has no readable ${name}.`);
      }
      return value;
    };
    const severity = field("severity");
    if (!auditSeverities.includes(severity)) {
      throw new Error(
        `An advisory of the audit data has an unsupported severity: ${JSON.stringify(severity)}.`,
      );
    }
    return {
      id: field("github_advisory_id"),
      severity,
      module: field("module_name"),
    };
  });
};

// Every problem is collected, so one run lists everything a person has to fix.
const exceptionsOf = (entries: unknown, problems: string[]): Exception[] => {
  if (!Array.isArray(entries)) {
    problems.push("The exceptions file must hold a list of exceptions.");
    return [];
  }
  return (entries as unknown[]).flatMap((entry, index) => {
    const label = `Exception ${index + 1}`;
    if (!isRecord(entry)) {
      problems.push(`${label} must be an object with id, reason, and until.`);
      return [];
    }
    const { id, reason, until } = entry;
    const before = problems.length;
    if (typeof id !== "string" || id === "") {
      problems.push(`${label} needs an id, the GitHub advisory identifier.`);
    }
    if (typeof reason !== "string" || reason.trim() === "") {
      problems.push(`${label} needs a reason.`);
    }
    if (typeof until !== "string" || !isCalendarDate(until)) {
      problems.push(`${label} needs until, a date written as YYYY-MM-DD.`);
    }
    return problems.length === before ? [{ id: String(id), until: String(until) }] : [];
  });
};

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const readAuditData = (file: string | undefined): string => {
  if (file !== undefined) {
    return readFileSync(file, "utf8");
  }
  // pnpm audit exits 1 when it finds advisories, so the exit status says nothing here and the policy reads the JSON. One command string through the shell, because pnpm on Windows can be a .cmd shim, which only a shell starts.
  const run = spawnSync("pnpm audit --json --audit-level info", {
    cwd: repositoryRoot,
    encoding: "utf8",
    shell: true,
    maxBuffer: 256 * 1024 * 1024,
  });
  return run.stdout;
};

const main = (): number => {
  const exceptionsFile = process.argv[3] ?? `${repositoryRoot}audit-exceptions.json`;
  const problems: string[] = [];
  const exceptions = exceptionsOf(
    parseJson(readFileSync(exceptionsFile, "utf8"), "The exceptions file"),
    problems,
  );
  for (const problem of problems) {
    console.error(problem);
  }

  const advisories = advisoriesOf(parseJson(readAuditData(process.argv[2]), "The audit data"));
  // An exception holds through the day of its date in UTC, and the advisory blocks again on the next day.
  const today = new Date().toISOString().slice(0, 10);
  const excepted = new Set(
    exceptions.filter((exception) => exception.until >= today).map((exception) => exception.id),
  );
  const isBlocking = (advisory: Advisory): boolean =>
    blockingSeverities.includes(advisory.severity) && !excepted.has(advisory.id);
  for (const advisory of advisories) {
    const label = isBlocking(advisory) ? "blocking" : "not blocking";
    console.log(`${label}: ${advisory.id} ${advisory.severity} ${advisory.module}`);
  }
  return problems.length > 0 || advisories.some(isBlocking) ? 1 : 0;
};

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
