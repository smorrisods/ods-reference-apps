# 1. Shared content and response locale

**Status:** Proposed direction; shared content and CMS integration are planned. The locale contract and typed client are implemented; locale-aware mock responses are not.

## Context

[DS-2954](https://ontariodotca.atlassian.net/browse/DS-2954) describes sharing only the backend contract and mock between independently built framework apps. The same service also needs consistent, editable page copy in English and French without making its content or presentation depend on one framework. [DS-2955](https://ontariodotca.atlassian.net/browse/DS-2955) covers the API foundation.

## Decision

Use Sveltia for local content editing and maintain page copy in one shared, framework- and ODS-free static content source, bundled separately into each app. Page copy is not an API endpoint. This is an explicit extension of DS-2954's backend-only sharing, not permission to share app components or framework integrations. Content validation is planned to require both translations and enforce editorial invariants such as at most one featured program and one active critical notice.

Images and other shared content assets are also planned to be managed through Sveltia in one framework-independent shared source and included separately in each app build with paths appropriate to that app's deployment base. This does not include app-specific framework or ODS assets.

Select API response language with the `X-Locale` request header, accepting `en` or `fr`, defaulting to English when omitted, and returning 400 for unsupported values. The shared typed client sends its configured locale on every request, including POST. Localised program slugs identify resources and do not select response language. Cacheable localised responses must include `X-Locale` in `Vary`.

The donation-options endpoint is specified in the contract to supply configurable choices; its mock implementation and developer-oriented endpoint diagnostic pages in the three apps are planned, not complete.

## Consequences

Bundled shared content can provide consistent copy without a runtime page-copy API, but changes require rebuilding each app. The shared content's allowed imports and boundaries must be defined and enforced without coupling it to a framework or ODS. Existing app boundary rules allow API type imports but do not yet permit the runtime client; that adoption decision remains open.

Asset handling must consider correct paths at root and subpaths, accessible alternatives such as appropriate alt text, licensing, and validation of content and asset references. The applicable rules and validation approach remain to be decided; shared asset management and build integration are not implemented.

A header separates response language from resource paths and allows the same resource slug to be used with either language. It also makes cache variation essential and may require CORS preflight handling for cross-origin requests. The current mock ignores locale and does not implement the specified 400 or `Vary` behaviour; neither a server nor end-to-end locale handling is established. The exact CMS storage, editing workflow and content schema remain to be implemented and validated.
