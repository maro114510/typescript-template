# Contributing

Thank you for helping. This guide is how to propose a change. The [development guide](docs/development.md) covers day-to-day work, and [`AGENTS.md`](AGENTS.md) holds the rules that every contributor, human or agent, follows.

To report a vulnerability, follow the [security policy](SECURITY.md) and never open a public Issue.

## Propose a change

1. Search the open Issues and pull requests, then open an Issue that describes the problem or the change, unless the fix is a typo.
2. Fork the repository, or create a branch if you have write access, and make one change that does one thing.
3. Install the dependencies from the lockfile:

   ```bash
   pnpm install --frozen-lockfile
   ```

4. Make the change, with a test that asserts its outcome when it changes behavior.
5. Run every gate, and see it exit 0 before you push:

   ```bash
   pnpm run check
   ```

6. Open a pull request. Its title follows [Conventional Commits](https://www.conventionalcommits.org/), such as `fix: handle an empty name`, because CI rejects any other title and the release tool reads the type.

CI runs the same gates on your pull request. If a gate fails, the [troubleshooting table](docs/development.md#troubleshooting) says what to do.

## Rules

[`AGENTS.md`](AGENTS.md) lists the rules a review checks, and the decision records in [`docs/decisions`](docs/decisions/) explain the tool choices behind them.
