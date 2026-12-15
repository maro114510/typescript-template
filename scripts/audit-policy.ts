import { readFileSync } from "node:fs";

const blockingSeverities = ["high", "critical"];

const audit = JSON.parse(readFileSync(process.argv[2] ?? "", "utf8")) as {
  advisories: Record<string, { github_advisory_id: string; severity: string }>;
};
const blocking = Object.values(audit.advisories).filter((advisory) =>
  blockingSeverities.includes(advisory.severity),
);
for (const advisory of blocking) {
  console.log(advisory.github_advisory_id);
}
process.exitCode = blocking.length > 0 ? 1 : 0;
