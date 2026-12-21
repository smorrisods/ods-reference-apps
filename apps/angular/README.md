# Trillium Community Centre: Angular

The Angular version of the Trillium Community Centre reference app, built with the [Ontario Design System](https://designsystem.ontario.ca/) (ODS) 9.2.2. It follows the same behaviour as the React and Next.js versions; only the code differs. This is a reference, not a production app.

## Run it

Use Node 24 and pnpm 11.25.0, then from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @ods-reference/angular dev
```

Open `http://127.0.0.1:4200/`, which redirects to `/en`. Other commands:

- `pnpm --filter @ods-reference/angular lint` and `test:unit` check the code.
- `pnpm --filter @ods-reference/angular build [--base-href=/path/]` builds static files into `dist/angular-proof/browser`.
- `pnpm --filter @ods-reference/angular preview` serves that build on `http://127.0.0.1:4183/`.
- `pnpm --filter @ods-reference/angular test:e2e` runs the Playwright tests against the preview. There are none yet.

## How it works

- **Client-side only.** The app is rendered in the browser and uses client-side routing. Build-time prerendering is exclusive to the Next.js app. The build emits `404.html` as a copy of `index.html` so static hosts can load deep links and refreshes.
- **Standalone components** under `src/app/`: `app.config.ts`, `app.routes.ts`, `core/`, `layout/`, `pages/` and `shared/`. Components and their unit tests live together.
- **Language.** Routes start with a language code (`/en/...`). A guard calls `LocaleService`, which sets the `@ngx-translate/core` language and `<html lang>`. The ODS components follow `<html lang>`. Only English ships for now; add `fr` to `supportedLocales` in `core/locale/locale.ts` when it is ready.
- **Data.** `ApiClient` in `core/api` wraps the typed client from `services/api`. Its mode comes from the `API_CONFIG` token: `http` (default) or `local`, which uses a supplied `fetch`. The mock API runs in the browser through MSW.
- **Base path.** `--base-href` sets the `<base href>`, and the build script rebases ODS asset URLs to match.

## How it uses ODS

- **Styles.** `src/styles.scss` loads the ODS Sass entry point from `@ongov/ontario-design-system-component-library-angular` and sets `$asset-base-path`.
- **Components.** The wrapper's components come from `ComponentLibraryModule`, which standalone components import.
- **Assets.** `angular.json` copies the ODS fonts, favicons and images from `dist/component-library/assets` into `assets`.
- **Gaps and workarounds** are tagged `ODS-GAP` and `ODS-WORKAROUND` in the source.

## Lifting the app out of the monorepo

Copy `apps/angular` and replace the `workspace:*` dependencies. `@ods-reference/api` provides the typed client and `@ods-reference/mock-api` provides the MSW handlers and shared content. Either publish them or copy the generated client and the handlers in. The `build:content` step also reads the shared `content/` directory. The `noindex` robots tag in `src/index.html` is for the demo; remove it when adapting the app.
