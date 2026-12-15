import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const blockingSeverities = ["high", "critical"];

type Advisory = { id: string; severity: string };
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

const advisoriesOf = (audit: unknown): Advisory[] => {
  const advisories = isRecord(audit) ? audit["advisories"] : undefined;
  return Object.values(isRecord(advisories) ? advisories : {}).flatMap((advisory) =>
    isRecord(advisory)
      ? [{ id: String(advisory["github_advisory_id"]), severity: String(advisory["severity"]) }]
      : [],
  );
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
const auditFile = process.argv[2] ?? "";
const exceptionsFile = process.argv[3] ?? `${repositoryRoot}audit-exceptions.json`;

const problems: string[] = [];
const exceptions = exceptionsOf(JSON.parse(readFileSync(exceptionsFile, "utf8")), problems);
// An exception holds through the day of its date in UTC, and the advisory blocks again on the next day.
const today = new Date().toISOString().slice(0, 10);
const excepted = new Set(
  exceptions.filter((exception) => exception.until >= today).map((exception) => exception.id),
);

const blocking = advisoriesOf(JSON.parse(readFileSync(auditFile, "utf8"))).filter(
  (advisory) => blockingSeverities.includes(advisory.severity) && !excepted.has(advisory.id),
);
for (const problem of problems) {
  console.error(problem);
}
for (const advisory of blocking) {
  console.log(advisory.id);
}
process.exitCode = problems.length > 0 || blocking.length > 0 ? 1 : 0;
