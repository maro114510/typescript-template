# typescript-template

A general-purpose TypeScript project template, under construction.

The goal: a repository generated from this template passes CI from its first commit, rejects broken code, types, tests, and workflows, and can cut a versioned, immutable package release through a PR.

Progress is tracked in this repository's Issues.

## Pre-commit hook

A pre-commit hook rejects a commit that stages an unformatted file or a file that holds a secret. It is opt-in, because an automatic install would change the Git directory that every worktree shares. Installing the dependencies never installs it. CI stays the final gate.

To opt in, run this once in your clone:

```bash
pnpm exec lefthook install
```

## License

[MIT](LICENSE)
