import { readFileSync } from "node:fs";

const audit = JSON.parse(readFileSync(process.argv[2] ?? "", "utf8")) as {
  advisories: Record<string, { github_advisory_id: string }>;
};
const advisories = Object.values(audit.advisories);
for (const advisory of advisories) {
  console.log(advisory.github_advisory_id);
}
process.exitCode = advisories.length > 0 ? 1 : 0;
