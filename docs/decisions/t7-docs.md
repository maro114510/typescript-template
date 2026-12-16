# T7: Document set and onboarding approach

Status: decided on 2026-12-16.

A repository made from this template gets its files and nothing else: no history, no settings, no replaced names. This record fixes which documents the template ships, the convention for the AI agent instructions, and how a generated repository is made its own, before any of them is written. It decides the set and the approach, not the wording: the Issues that follow write each document inside what this record sets.

Every external claim below carries a source tag such as [S1], and every claim about an Issue of this repository a tag such as [I1]. The Sources section maps each tag to a URL and the date it was accessed. The records of this repository are cited by tag: the script contract from [docs/decisions/t2-layout.md](t2-layout.md) as [T2], the supply chain rules from [docs/decisions/t5-supply-chain.md](t5-supply-chain.md) as [T5], and the release mechanism from [docs/decisions/t6-release.md](t6-release.md) as [T6].

No spike was run for this record, as the Issue allows. The counts of places that name the template were taken from the files of this repository on the date above.

## Candidates

### Documents

| Candidate | What it is | Tag |
|---|---|---|
| README | Purpose, non-goals, steps from "Use this template" to a green CI, commands, design choices | C1 |
| Development guide | Day-to-day work in a generated repository: running one gate, hooks, CI jobs, releases, troubleshooting | C2 |
| Onboarding guide | The replacements and settings that make a generated repository its own | C3 |
| AGENTS.md | Rules for AI agents, expanded from the minimal file | C4 |
| Contributing guide | How to propose a change | C5 |
| Security policy | Supported versions and how to report a vulnerability | C6 |
| Code owners | Who reviews which paths | C7 |
| Issue and pull request templates | Forms that shape an Issue or a PR | C8 |
| Code of conduct | Standards for the community and how they are enforced | C9 |
| Support file | Where to ask for help | C10 |
| Architecture document | The baseline and the reasons for it | C11 |
| Variants document | What a server, web, or library project adds | C12 |
| Releases document | How to cut a release | C13 |
| Changelog | The history of released versions | C14 |

### Convention for AI agent instructions

| Candidate | What it is |
|---|---|
| One `AGENTS.md` | A single file at the root that many agents read [S1] |
| `AGENTS.md` plus a file per tool | `CLAUDE.md`, `GEMINI.md`, and the like, each holding or importing the rules |
| A file per tool only | The rules written in each tool's own file |

### Onboarding approach

| Candidate | What it is |
|---|---|
| A manual list | A document lists every edit and setting, with one command that finds a leftover |
| A one-time setup script | A script under `scripts` that rewrites the names, then deletes itself or stays |
| A scaffolder | A generator that asks questions and writes the project |

## Comparison

### Documents

The criteria are the Issue's: a public repository needs the document, and the template cannot keep it true without effort.

| Document | Needed by a public repository | Kept true by | Verdict |
|---|---|---|---|
| C1 README, C2 development guide | Yes. GitHub's community profile expects a README [S2], and the README Issue requires a start-to-green-CI path [I2] | Verification in the Issues that write them: every listed command exists and every link resolves [I2] | Write |
| C3 Onboarding guide | Yes, because a template copies files only and replaces nothing [S3] | A leftover search command that the guide runs, and the temporary-copy check of [I3] | Write |
| C4 AGENTS.md | Yes. It is the one place agents read [S1] | The gates cite it [T2] | Write |
| C5 Contributing guide | GitHub links it from every new Issue and PR [S4] | The script names of [T2] | Write |
| C6 Security policy | Yes. The community profile lists it [S2], and the policy tells a reporter where to go [S5] | Private vulnerability reporting is a repository setting, separate from the file [S6] | Write, with the setting in the onboarding |
| C7 Code owners | Only with owners that exist: an owner needs write access, and an invalid line is skipped [S7] | A generated repository must replace the owner | Write, with one owner |
| C8 Templates | They shape Issues and PRs [S8] | Forms need valid keys to count in the community profile [S2] | Write |
| C9 Code of conduct | The community profile lists it [S2], but GitHub advises adopting one only if the owner is willing and able to enforce it [S9] | It needs an enforcement contact, which a generated repository must replace | Leave out |
| C10 Support file | Optional [S10] | The README says to open an Issue | Leave out |
| C11 Architecture document | No. The records in `docs/decisions` already hold the baseline and the reasons [T2] | A second text would drift from them | Leave out |
| C12 Variants document | No. The Epic leaves frameworks, databases, Docker, and monorepos out of scope [I1] | It would describe what the template does not do | Leave out |
| C13 Releases document | The mechanism is in [T6], and the steps a person runs are few | The development guide holds them as a section | Fold into C2 |
| C14 Changelog | No. release-please writes it when the first release is cut [T6] | A hand-written file would collide with the generated one | Leave out |

### AGENTS.md convention

| Criterion | One `AGENTS.md` | Plus a file per tool | A file per tool only |
|---|---|---|---|
| Works with several agents | Yes. Many tools read it [S1] | Yes | Only the tools that have a file |
| Works with Claude Code | Yes, from v2.1.277. The default loads `AGENTS.md` when the working directory and its parents contain none of `CLAUDE.md`, `.claude/CLAUDE.md`, or `CLAUDE.local.md` [S11] | Yes, with an import in `CLAUDE.md` or the user setting that loads both files [S11] | Yes |
| Duplicated instructions | None | Possible, and an import line per tool | One copy per tool |
| Tools that need a setting to read it | Gemini CLI and Aider need a line in their own configuration [S1] | None | None |
| Files to keep true | One | Several | Several |

### Onboarding approach

The table lists the places a generated repository needs to change, including files the follow-up Issues will add. References to the original template in `docs/decisions/` are part of the records' history and keep their original targets.

| Place | Edit |
|---|---|
| `package.json` `name` | Replace |
| `package.json` `version` | Reset |
| `README.md` heading, and the badges and links [I2] write | Replace |
| `LICENSE` holder | Replace, keeping the license text |
| `.release-please-manifest.json` | Reset to its initial state |
| `CHANGELOG.md`, once the template has released | Delete |
| `.github/CODEOWNERS` [I4] | Replace the owner |
| `.github/ISSUE_TEMPLATE/config.yml` [I4] | Replace the security `contact_links` URL with the generated repository's private vulnerability reporting URL [S12] |
| Repository settings and apps [T5] [T6] [S6] | Apply the owner steps listed in the decision below |

| Criterion | Manual list | Setup script | Scaffolder |
|---|---|---|---|
| Edits to cover | About seven files, as listed above | The same, written as code | The same, and a question flow |
| A missed place is detectable | Yes, by a search for the template's name and owner | Yes, the same search | Yes |
| Covers settings and secrets | Yes, as text. A script or a scaffolder cannot set them either [S3] | No | No |
| Code to maintain | None | A file, its tests, and a Windows run [T2] | A package and a release path |
| Drift when a file is added to the template | The list is edited | The script is edited, and a file it does not know is missed silently | The same |
| The source Issue's advice | The source Issue says not to build a complex scaffolder [I7] | Only when the replacements span many places [I5] | Excluded [I7] |

Findings that drive the decision:

- A repository made from a template starts with one commit, with the files of the default branch unless all branches are chosen, and the documentation lists the directory structure, files, and branches as what it copies [S3]. So no old history needs rewriting, and a rename touches files only.
- A secret and a repository variable are not copied [T6], so the release switch starts off. The immutable release setting and rulesets are settings, not files, so no replacement can reach them. This part of onboarding is a checklist in any approach.
- GitHub's private vulnerability reporting is a repository setting that works apart from `SECURITY.md` [S6]. On the date above the setting is off for this repository, so the policy cannot name it as a working path until the owner turns it on.
- A code owner must have write access, and a line that names someone else is skipped, so a copied owner file protects nothing in a generated repository [S7].

## Decision

### Documents to write

| Path | Document | Written by |
|---|---|---|
| `README.md` | Purpose and non-goals, getting started, commands, design choices | [I2] |
| `docs/development.md` | The development guide: running one gate, hooks, CI jobs, the release steps, troubleshooting | [I2] |
| `AGENTS.md` | The expanded agent rules, in the convention below | [I6] |
| `CONTRIBUTING.md` | The contributing guide | [I4] |
| `SECURITY.md` | The security policy with the private reporting path | [I4] |
| `.github/CODEOWNERS` | One owner, an account that exists | [I4] |
| `.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`, and `config.yml` | Two issue forms, and a chooser with a `contact_links` entry for private reporting and blank Issues turned off [S12] | [I4] |
| `.github/PULL_REQUEST_TEMPLATE.md` | The pull request template | [I4] |
| `docs/onboarding.md` | The onboarding guide | [I3] |

`LICENSE` already exists and changes only in its holder, during onboarding. The README states what each command guarantees by name and links [T2] for the full contract. The development guide does not repeat that table.

The documents left out are the code of conduct, the support file, the architecture and variants documents, the releases document, and the changelog, for the reasons in Comparison. No other community file is added.

### AGENTS.md convention

- One `AGENTS.md` at the root is the only agent instruction file. The template ships no `CLAUDE.md`, `GEMINI.md`, or other per-tool file, and no tool-specific configuration.
- It holds rules, not copies of other documents. It points to `docs/decisions` as authoritative and to [T2] for the commands, and it carries the rules that the gates rely on and that no tool setting can enforce.
- A tool that does not read `AGENTS.md` by default is set up by its user in their own clone, as that tool's documentation describes [S1]. The repository does not carry that setting.
- Claude Code users who keep local `CLAUDE.md` instructions, including `CLAUDE.local.md`, can use `/config` to set **Project instructions** to `claude-md-and-agents-md` and load both sets of instructions [S11].

### Onboarding approach

- A manual list in `docs/onboarding.md`, with no script and no scaffolder. The replacements cover about seven files, and the settings are outside any script's reach [S3].
- The list orders the edits, gives the settings to apply, and ends with one command that searches tracked files for the template's name and owner. The only permitted matches are license history allowed by the guide and historical references in `docs/decisions/` [I3].
- Install the Renovate app on the generated repository. Turn off Dependabot security updates and version updates, and leave Dependabot alerts enabled so Renovate can open vulnerability update PRs [T5].
- Apply the rulesets, enable immutable releases, install the release App and set up its secrets, and turn on the release switch last [T6].
- Enable private vulnerability reporting on the generated repository [S6]. `SECURITY.md` names it as the reporting path and carries no email address. The template owner enables the setting on the template before the policy merges.

Consequences:

- The README Issue writes `README.md` and `docs/development.md`, and checks every command against the package manifest and every relative link against the files [I2].
- The AGENTS.md Issue expands the file in the convention above and does not add a second file [I6].
- The community files Issue adds exactly the files in the table and no other [I4], and its owner line names an account that exists.
- The onboarding Issue writes `docs/onboarding.md` from the table in Comparison and verifies the rename in a temporary GitHub repository with another name and owner [I3]. After enabling private vulnerability reporting, follow the security link from that repository's issue chooser as a contributor without admin or security permissions and verify that it opens that repository's private report form [S6] [S12].

## Reversal conditions

| Decision | Reverse or revisit when | Move to |
|---|---|---|
| A manual list for onboarding | The list needs more than ten edits, or a leftover name is found in a generated repository after the list was followed | A one-time script under `scripts` that makes the edits and runs the leftover search, with tests on a temporary copy and a Windows run |
| No scaffolder | The template gains profiles that each need a different file set [I1] | A separate decision on a generator, after the profiles exist |
| No code of conduct | The repository gains outside contributors, or the owner names a contact who will enforce it [S9] | The document is added with that contact, and the onboarding lists it as a replacement |
| No support file | Support questions arrive in Issues often enough to need a redirect [S10] | A `SUPPORT.md`, or a contact link in the Issue chooser |
| Releases folded into the development guide | The release steps grow past one section, or the first release shows steps this record did not foresee | A `docs/releases.md` that the guide links |
| One `AGENTS.md` and no per-tool file | A major agent stops reading `AGENTS.md` and offers no setting to read it [S1] [S11] | A one-line file for that tool that imports `AGENTS.md` and holds no rules |
| One code owner | A second reviewer with write access joins | More lines, each with an existing owner [S7] |
| `SECURITY.md` without an email | Private vulnerability reporting is unavailable, as on a plan or repository type without it [S6] | A contact the owner chooses, listed as a replacement in the onboarding |

## Sources

All sources were accessed on 2026-12-16.

| Tag | URL | Accessed | Used for |
|---|---|---|---|
| T2 | docs/decisions/t2-layout.md in this repository | not applicable | The script names, their guarantees, and the no-shell-syntax rule |
| T5 | docs/decisions/t5-supply-chain.md in this repository | not applicable | The supply chain settings that a generated repository applies itself |
| T6 | docs/decisions/t6-release.md in this repository | not applicable | The release switch, the variable and secrets a template does not copy, and the first-release files |
| S1 | https://agents.md/ | 2026-12-16 | `AGENTS.md` as one file that many agents read, the closest file winning, and the settings that Gemini CLI and Aider need |
| S2 | https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/about-community-profiles-for-public-repositories | 2026-12-16 | The community profile checklist, including README, license, contributing guide, code of conduct, security policy, and the keys that templates need |
| S3 | https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template | 2026-12-16 | A repository from a template starting with one commit, and copying the files of the default branch or all branches |
| S4 | https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors | 2026-12-16 | `CONTRIBUTING.md` locations and the link GitHub shows on new Issues and pull requests |
| S5 | https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/add-security-policy | 2026-12-16 | `SECURITY.md` holding supported versions and how to report a vulnerability |
| S6 | https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately and https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository | 2026-12-16 | Private vulnerability reporting as a repository setting separate from `SECURITY.md`, and who can enable it |
| S7 | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners | 2026-12-16 | Code owners needing write access, the file locations, and invalid lines being skipped |
| S8 | https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates | 2026-12-16 | Issue forms, the template chooser, and where Issue and pull request templates live |
| S9 | https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/adding-a-code-of-conduct-to-your-project | 2026-12-16 | Adopting a code of conduct only when the owner is willing and able to enforce it |
| S10 | https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/adding-support-resources-to-your-project | 2026-12-16 | A `SUPPORT` file as an optional pointer to support resources |
| S11 | https://code.claude.com/docs/en/memory#agentsmd | 2026-12-16 | Claude Code's minimum version for direct `AGENTS.md` support, the files that take precedence by default, and the Project instructions setting |
| S12 | https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository#configuring-the-template-chooser | 2026-12-16 | The issue chooser's `contact_links` URLs and blank issue setting |
| I1 | https://github.com/maro114510/typescript-template/issues/1 | 2026-12-16 | The Epic: purpose, scope, and no scaffolder or framework support |
| I2 | https://github.com/maro114510/typescript-template/issues/41 | 2026-12-16 | The README and development guide Issue and its checks |
| I3 | https://github.com/maro114510/typescript-template/issues/44 | 2026-12-16 | The onboarding Issue and its temporary-copy check |
| I4 | https://github.com/maro114510/typescript-template/issues/43 | 2026-12-16 | The community files Issue and its checks |
| I5 | https://github.com/maro114510/typescript-template/issues/40 | 2026-12-16 | The Issue of this record: a script only if replacements span many places |
| I6 | https://github.com/maro114510/typescript-template/issues/42 | 2026-12-16 | The AGENTS.md Issue |
| I7 | https://github.com/maro114510/ideas/issues/59 | 2026-12-16 | The source Issue: no complex scaffolder, and a one-time setup script only if replacements are many |

Private vulnerability reporting state for this repository, read with `gh api repos/maro114510/typescript-template/private-vulnerability-reporting` on 2026-12-16: `{"enabled":false}`.
