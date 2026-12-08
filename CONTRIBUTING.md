# Contributing to Durendal for AMIS

Thank you for considering contributing to Durendal for AMIS! Following these guidelines helps keep reviews fast and the codebase maintainable.

## What We're Looking For

- Bug reports and reproducible fixes
- Quality-of-life improvements, layout/responsive fixes, and academic planning enhancements
- Potential support for other constitutent universities' AMIS
- Documentation improvements

## What We're Not Looking For

- Features that bypass AMIS access controls, rate limits, or security boundaries
- Unrelated refactors or reformatting mixed into feature/bugfix PRs
- General AMIS account/enlistment support questions (contact your CU's AMIS support instead)

## Ground Rules

- Keep changes focused and minimal. One fix or feature per pull request.
- Open an issue first before working on large features or architectural changes.
- All code must pass `pnpm check` and be formatted with `pnpm format`.
- Always use curly braces for conditionals (even single-line `if` statements).
- Contributions are licensed under the project's [Mozilla Public License 2.0 (MPL 2.0)](LICENSE).

## Getting Started

1. Fork the repository and clone your fork.
2. Copy `.env.example` to `.env` and fill in the required values.
3. Install dependencies:

```sh
pnpm install
```

4. Create a branch for your change, make your edits, and verify:

```sh
pnpm check
pnpm format
pnpm dev # this will run indefinitely and watch for changes
pnpm run:xpi # or run:crx (in a separate terminal)
```

5. Open a pull request against `main` with a clear description of what changed and why.

## Reporting Bugs

Before opening a bug report, check existing issues to avoid duplicates. When filing a new issue, please include:

1. Browser and OS version (e.g., Firefox 154 on Linux / Chrome 130 on Windows)
2. Extension version (shown in Settings -> About Durendal)
3. Steps to reproduce
4. Expected behavior vs. actual behavior
5. Any relevant browser console errors (redact personal/auth info before posting)

For security vulnerabilities, do **not** open a public issue. Contact the maintainer privately instead.

## Suggesting Features

Open an issue describing:

- What problem the feature solves
- How you expect it to work
- Whether it fits within a client-side, read-only/UX companion extension

## Code Review Process

Pull requests are reviewed by the maintainer as time permits. You may be asked to rebase on `main` or make small adjustments before merging.
