# AGENTS.md

Rules for AI agents working in this repository. This is the minimal version; a fuller one replaces it later.

## Run `check` before claiming done

Run `pnpm run check` and see it exit 0 before you say any work is done, fixed, or passing. If it fails, the work is not done.

## Follow `docs/decisions/`

The records in [`docs/decisions/`](docs/decisions/) are authoritative for tool and rule choices. Use the tools and settings they choose.

## Never

- Suppress lint: no disable comments, no turned-off rules, no ignored files to make a lint gate pass.
- Write an empty test: every test asserts the behavior it names.
- Pad coverage: no test that runs code without asserting its outcome, and no coverage exclusions or lowered thresholds to reach a number.
