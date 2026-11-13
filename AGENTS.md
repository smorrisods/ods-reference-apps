# Repository Guidelines

## Project Structure & Module Organization

This repository is a monorepo for the Ontario Design System reference apps: one small, fictional community centre service (the Trillium Community Centre) built in React, Next.js and Angular.

- `apps/`: the framework implementations (React, Next.js and Angular).
- `services/`: supporting services shared by the apps.
- `tooling/`: shared tooling and configuration.
- `docs/`: repository documentation.

The workspace has not been scaffolded yet, so some of these directories are placeholders.

## Build, Test, and Development Commands

Use the Node version defined in `.nvmrc`. Add package-manager, build and test commands here as the workspace is scaffolded.

## Coding Style & Naming Conventions

Formatting is enforced with Prettier and `.editorconfig`: tabs for indentation, width `2`, single quotes, semicolons, trailing commas, and `printWidth: 120`. Follow existing patterns in nearby files. Use BEM naming for SCSS classes. Keep changes narrow in scope and update the README or docs when behaviour changes.

- **Spelling:** Use Canadian spelling for anything that does not require American spelling, including UI strings, variables, and comments. Examples: `colour`, `centre`, `behaviour`.
- **Markdown wrapping:** Do not hard-wrap markdown files (repo docs, PR descriptions, and GitHub issues) &mdash; write each paragraph or list item as a single long line and let the renderer soft-wrap it. Code comments and commit message bodies should still be wrapped (keep commit body lines under 100 characters, per below).

## Commit & Pull Request Guidelines

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and always include a body. The full rules (subject format, body content, backticks, wrapping and shell safety) are in [CONTRIBUTING.md](./CONTRIBUTING.md#commit-messages). Write commit messages to a file and use `git commit -F <file>` rather than `git commit -m`.

Open PRs against `main`.

- **PR title format:** `DS-1234: Concise subject`. If there is no Jira issue then omit this part and just start the PR title with a capital letter.
- **PR labels:** add labels before requesting review. Every PR must include at least one type label and one impacted app/area label. Add other applicable labels (for example priority).
- **PR description:** include a clear summary, outlining the changes within the PR, the motivation for the change, and any relevant context.
- **Spelling in PR content:** use Canadian spelling in PR titles, descriptions, comments, docs, and code unless US spelling is required by an external API, third-party contract, or fixed identifier.
