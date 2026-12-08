# 1. Shared content and response locale

**Status:** Proposed direction. The locale contract and typed client are present on this branch. Shared content, the local editor, asset integration and locale-aware mock responses are implemented on the API foundation branch at commit `8d108a5e2d55552e1d0b31edb5ca2ba3e511dd38`; they are not yet integrated into this branch.

## Context

[DS-2954](https://ontariodotca.atlassian.net/browse/DS-2954) describes sharing only the backend contract and mock between independently built framework apps. The same service also needs consistent, editable page copy in English and French without making its content or presentation depend on one framework. [DS-2955](https://ontariodotca.atlassian.net/browse/DS-2955) covers the API foundation.

## Decision

Use Sveltia for local content editing and maintain page copy in one shared, framework- and ODS-free static content source, bundled separately into each app. Page copy is not an API endpoint. This is an explicit extension of DS-2954's backend-only sharing, not permission to share app components or framework integrations. The API foundation implementation validates both translations and editorial invariants such as at most one featured program and one active critical notice.

Manage shared images through Sveltia and include validated copies separately in each app build, with paths appropriate to the app's deployment base. This does not include app-specific framework or ODS assets. The API foundation implementation stores image files in `content/assets/`, metadata in Sveltia sidecars and a registry in `content/data.json`. Registry entries require a stable unique ID and English and French alt text; source and rights notes are optional. Programs reference registered image IDs separately, so images do not require a program association.

The local editor is served only on loopback with `pnpm content:editor`; it uses Sveltia's Local Repository workflow and an unpinned CDN script. Editors save and review changes and commit them manually. `pnpm content:sync-assets` explicitly registers uploaded images and metadata; content lint and app builds validate but do not rewrite the registry. Deletions require removing program references, deleting the image, previewing missing records and explicitly naming the records to remove. Ordinary sync does not silently delete registry entries.

Select API response language with the `X-Locale` request header, accepting `en` or `fr`, defaulting to English when omitted, and returning 400 for unsupported values. The shared typed client sends its configured locale on every request, including POST. Localised program slugs identify resources and do not select response language. Cacheable localised responses must include `X-Locale` in `Vary`.

The donation-options endpoint is specified in the contract to supply configurable choices; its mock implementation and developer-oriented endpoint diagnostic pages in the three apps are implemented on the API foundation branch.

## Consequences

Bundled shared content can provide consistent copy without a runtime page-copy API, but changes require rebuilding each app. The shared content's allowed imports and boundaries must be defined and enforced without coupling it to a framework or ODS. This branch's app boundary rules allow API type imports but do not yet permit the runtime client; the API foundation implementation adds narrow exceptions for its diagnostic pages.

The asset pipeline accepts JPEG, PNG, WebP and SVG images up to 1 MiB, checks raster signatures and sanitises SVG output with DOMPurify and a strict element and attribute allowlist. It rejects unsafe paths, symlinks, invalid or missing files, unregistered images, missing metadata and dangling program references; external SVG paint references are rejected. Only sanitised SVG output is bundled. Source and rights notes are not verified; editors remain responsible for permitted use. French text and alt text are provisional.

Sveltia cannot identify ID-based program references as media usages, so editors must review links before deletion; validation blocks dangling references afterwards. The editor requires a Chromium-based browser with File System Access and internet access, and is not included in production apps. Hosted editing, remote authentication, automatic commits and deployment are not configured. An isolated Chromium check exercised editor saves, metadata and deletion with a simulated local repository, not a real filesystem picker. Root and subpath app builds and browser smoke profiles passed on the API foundation branch; actual deployment remains unverified.

A header separates response language from resource paths and allows the same resource slug to be used with either language. It also makes cache variation essential and may require CORS preflight handling for cross-origin requests. The mock on this branch ignores locale; the API foundation implementation supports locale selection, unsupported-locale errors and `Vary`. It is still a mock, not a server. The shared content schema is not automatically checked for API contract drift.
