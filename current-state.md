### Repo progress so far

- The Trillium Community Centre reference apps are the same small service built independently in React, Next.js and Angular. They share one OpenAPI contract and one MSW mock API.
- Set up a **pnpm monorepo** for three independent UI apps—React, Next.js and Angular—plus a shared OpenAPI contract and MSW mock API.
- Configured the apps to use **browser-based MSW in production builds**. Added localized mock responses and program listing, filtering, sorting and pagination behavior.
- Added shared content with bilingual program, category, location, notice, donation-option and page-copy data.
- Built a **local Sveltia editing workflow** with separate views and source files. The asset registry is now clearly named `content/assets.json`; asset syncing and validation protect metadata and program image references.
- Added content guardrails: validation for cross-file references and OpenAPI-defined choices; locked audience IDs and relationship-based audience selection; and a preview/apply command for intentional audience additions or renames.
- Decoupled mock handler behavior tests from editable production content, while retaining integration tests against the actual content. Added a GitHub Actions workflow for content validation and related tests.

### Next steps

- Devs to review repo/env & start building
- We'll tweak as need be
- Commit the latest Sveltia split and guardrail changes
- Playwright coverage
- i18n library integration tests (Angular: ngx-translate, React/Nextjs: i18next)


## Sequence of work

**Branch `DS-2954-foundations` (PR #1, committed)**
1. **Workspace.** A pnpm monorepo with pinned Node 24.22.3 and pnpm 11.25.0, five private packages and a frozen lockfile.
2. **Three proof apps.** React/Vite, Next.js (static export) and Angular, each with its own `lint`, `test:unit`, `build` and `dev`.
3. **Browser mock API.** Each app registers MSW in dev and production builds. Static builds work at a root path and at a subpath.
4. **Demo and smoke tests.** `pnpm demo` serves all three apps on port 4175, and `pnpm test:e2e` builds each app and checks MSW and Refresh in Chromium.
5. **Guardrails.**
   - Formatting (Prettier and EditorConfig) and Stylelint.
   - BEM-compatible class names.
   - A checker that validates the ODS workaround and gap tags.
   - Husky/commitlint commit-message checks.
   - Experimental import-boundary linting.
   - A devcontainer.
   - A `pnpm release:preview` dry run of semantic-release.
6. **Terminology.** Apps use "program" consistently.


**Branch `DS-2954-GitHub-Actions`:** a manually dispatched GitHub Pages workflow publishes the three apps and a landing page. Action references use version tags. The actual deployment is unverified.


**Branch `DS-2955-API-foundation` (PR #4)**


1. **Contract.** `services/api` holds an OpenAPI contract, generated types and a typed client. It is not a running server.
2. **Diagnostic pages.** Each app has temporary pages that call every endpoint.
3. **Shared content.** Validated bilingual content (`content/`) drives the mock API, and each app bundles its page copy.
4. **Asset pipeline and editor.** Shared images and their metadata are registered by `content:sync-assets`. A local Sveltia editor runs with `pnpm content:editor`. This is committed as `8d108a5`.


**Uncommitted on top of `8d108a5` (36 changed paths)**


1. **Split editor.** The single JSON file is now one source file per editor view. Temporary API diagnostics have their own file. `assets.json` replaces `data.json`.
2. **Locked IDs.** Audience IDs and the day, cost and availability fields are read-only in Sveltia. Labels stay editable. Programs pick audiences through a relation selector that stores IDs.
3. **Contract checks.** Days, costs and availability are validated against OpenAPI. A new `.github/workflows/content.yml` runs the content checks and mock tests in CI. The hosted run is unverified.
4. **Collection ID tool.** `pnpm content:edit-collection-ids` takes a collection (`audiences`, `categories`, `locations`, `programs` or `notices`) and does preview-first renames, plus `add` for audiences and categories. It uses an apply token, a lock and journal, rollback and `--recover`, and it updates every reference.
5. **Test decoupling.** Mock-handler tests use a controlled fixture. Separate integration tests compare the default handlers with the real content in both locales.


## Limits to mention in the demo

- **Branch order:** PR #4 and `DS-2954-foundations` are separate branches.
- **Editor:** the editor's ID locks protect only the editor; manual JSON edits can bypass them, though validation still rejects bad references.
- **Writes:** multi-file writes aren't atomic against power loss or uncooperative editors.
- **Unverified:** the hosted CI run, the GitHub Pages deployment, and the native folder picker in the editor. I tested the editor with a simulated filesystem.


## Deferred

- A program-filter UI in all three apps.
- i18n library integration per app.
- The ADR update for the asset pipeline and editor, which was handled on a separate docs branch.


## To demo

- `pnpm demo` shows all three apps.
- `pnpm content:editor` opens the editor at `http://127.0.0.1:4177/admin/index.html`.
- `pnpm content:edit-collection-ids --preview rename categories community neighbourhood` shows the migration preview without writing anything.