# Contributing to the Ontario Design System Reference Apps

Thanks for your interest in contributing. This guide covers the minimum steps to propose changes.

## Quick Start

1. Clone the repository.
2. Use the Node version in [`.nvmrc`](./.nvmrc).
3. Read [AGENTS.md](./AGENTS.md) for code style, spelling and commit conventions.

Install, build and test instructions will be added as the workspace is scaffolded.

## Branches

Create a descriptive branch from `main`. External contributors should fork the repository and open a pull request from their fork.

## ODS friction tags

Use `ODS-WORKAROUND` when app code works around an ODS defect or missing behaviour. Include the underlying Design System Jira key and a short reason on the same line:

```ts
// ODS-WORKAROUND(DS-3012): input does not emit change on autofill
```

Use `ODS-GAP` for custom code needed because ODS does not provide the capability. Include a short reason and, when available, the Design System Jira key:

```ts
// ODS-GAP: no pagination component
// ODS-GAP(DS-1234): no card variant with an image and a badge
```

Run `pnpm lint:tags` to validate the syntax and report occurrence counts per app; root `pnpm lint` also runs this check. Workaround keys are required, gap keys are optional, and any supplied key must use `DS-` followed by digits. Both tags require a non-empty reason after the colon on the same line. Counts include malformed occurrences, which are reported with their file and location and cause the check to fail; no Jira connection or issue verification is required.

The check scans comments in the three apps' `src/` JavaScript, TypeScript, CSS, SCSS and HTML files, plus each app's root `index.html` when present. It excludes `*.test.*` and `*.spec.*` files, conventional test and fixture directories (`test`, `tests`, `__tests__`, `e2e`, `__snapshots__`, `__mocks__`, `fixtures` and `__fixtures__`), `generated` and `__generated__` directories, `*.generated.*` files, dependencies and public assets. In HTML it checks HTML comments only; it does not inspect embedded scripts or styles, or comments inside template strings. CI job summaries are deferred.

## Commit Messages

This repository follows [Conventional Commits](https://www.conventionalcommits.org/). Every commit has a subject and a body.

After `pnpm install`, the Husky `commit-msg` hook checks messages with the same `@commitlint/config-conventional` preset as the Ontario Design System. Run `pnpm lint:commit --edit <message-file>` to check a message manually and `pnpm test:commitlint` to check the configuration. The preset permits a missing body and does not enforce all of the writing guidance below; the body remains required by this repository's convention. Git hooks can be bypassed and CI enforcement is not yet configured.

### Subject

- Use the format `type(scope): subject`, for example `docs(readme): add setup instructions`.
- Use a lowercase, imperative subject, and keep it under 100 characters.
- Use `test:` for test-only changes, including fixes to the tests themselves. Use `fix:` only when it fixes application code.
- Use `ci:` or `build:` when the main change is to workflows or build behaviour, and `chore:` for housekeeping.

### Body

- Explain what changed and why, not how.
- Describe that commit only, not the history of the branch or the project.
- Use markdown where it helps: **bold**, _italics_, `code` and flat bullet lists. Do not use markdown headings. Use **bold labels** if the body needs sections.
- Backtick every code-level reference: function, type and variable names, file and directory paths, package names, config keys and CLI flags. Use quotes instead for plain-English descriptions and user-facing text, since they aren't code.
- Hard-wrap paragraphs at roughly 72 to 100 characters, and never over 100. This is the one place markdown prose is wrapped.
- Put a blank line between the subject and the body.

### Shell safety

Commit bodies often contain backticks and `$()`, which the shell will expand if they appear in a double-quoted string.

- Do not pass a markdown-heavy body through `git commit -m "..."`.
- Write the message to a file with a single-quoted heredoc and commit with `git commit -F <file>`.
- Check the stored message with `git log -1 --pretty=fuller` and amend straight away if the shell altered it.

### Example

```text
docs(readme): add contributor links

**What changed**

- Link `CONTRIBUTING.md` from the "Contributing" section of `README.md`.
- Point Design System feedback at Jira instead of GitHub issues.

**Why**

Contributors need one place to find the commit and PR rules, and
component feedback belongs with the Design System team.
```

## Pull Requests

1. Keep your branch up to date with `main`.
2. Open a pull request against `main` with a title in the form `DS-1234: Concise subject` (omit the Jira key if there is none) and a description covering the summary, the motivation and any relevant context.
3. Add at least one type label and one impacted app or area label.

## Feedback About the Design System

If you hit a problem with an Ontario Design System component, style or token while working in this repository, report it to the Design System team through Jira rather than opening a GitHub issue here.
