# AGENTS.md

Rules for AI agents working in this repository.

## Run `check` before claiming done

Run `pnpm run check` and see it exit 0 before you say any work is done, fixed, or passing.

## Follow `docs/decisions/`

The records in [`docs/decisions/`](docs/decisions/) are authoritative for tool and rule choices.

## Never

- Suppress lint, by a disable comment or by turning off or ignoring a rule to make a lint gate pass.
- Write an empty test, one that asserts nothing about the behavior it names.
- Pad coverage, by tests that run code without asserting its outcome, or by excluding code from coverage.
