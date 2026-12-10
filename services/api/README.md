# API contract and client

`@ods-reference/api` defines the OpenAPI 3.1 contract in `openapi.yaml` and exports generated TypeScript types and a typed client. It is not a running server. The shared MSW package assembles, validates and compiles the JSON source files in `content/` before building contract-shaped responses for all seven operations, including English/French sample strings and simulated donation outcomes. The three proof apps expose these examples through API diagnostics views.

Program `cost` is a non-negative number of Canadian dollars, including fractional amounts. Donation `amount` and `amountPresets` are positive whole Canadian dollars; presets are suggestions, not a restriction.

Program schedules are either single-day occurrences or weekly recurrences with selected weekdays and an inclusive start/end date range. Both variants require a start time; end time is optional. Dates and 24-hour `HH:mm` wall-clock times use the fixed `America/Toronto` timezone. The mock derives a single-day schedule's weekday for the `day` filter and facets, and app program cards display the localized dates and times when schedules are present.

After changing the contract, run `pnpm --filter @ods-reference/api generate:types` and include the updated `src/generated/openapi.d.ts` in the same change. `pnpm --filter @ods-reference/api lint` validates the contract, checks that generated types match and type-checks the package. `pnpm --filter @ods-reference/api test:unit` also runs the client and drift tests. `pnpm --filter @ods-reference/api build` checks for drift without rewriting generated types and compiles the client to ignored `dist/`; build the package before importing `@ods-reference/api/client`.

```ts
import { createApiClient } from '@ods-reference/api/client';

const client = createApiClient({ baseUrl: 'https://example.test/api', fetch: globalThis.fetch, locale: 'fr' });
const { data, error, response } = await client.GET('/programs', {
	params: { query: { page: 1 } },
});
if (error) {
	console.error(response.status, error.title);
} else {
	console.log(data.items);
}
```

`baseUrl`, `fetch` and `locale` are optional client options. The client sends its configured `X-Locale` on every request, including POST, defaulting to `en`; create another client to use `fr`. Its configured locale takes precedence over per-request header values. Other clients may omit the header for English; unsupported values return 400. Program slugs identify resources independently of the response language. Cacheable localised mock responses include `X-Locale` in `Vary`. The mock translations are limited to its fictional sample fixtures and do not represent production content.

Non-2xx responses are returned as `error` with the original `response`; network failures reject. The client supplies TypeScript types, not runtime response validation.

The donation contract and mock are simulation only. Never use real payment information. The only test card numbers specified are `4242 4242 4242 4242` for success and `4000 0000 0000 0000` for decline; valid unexpired expiry and a 3–4 digit security code are also required. Payment details must never be persisted, logged or echoed in responses; the diagnostics view redacts the payment object from its request preview. No payment is processed or persisted.

The diagnostics are proof examples, not a production API. `GET /programs` supports the contract's localised substring search, exact-match filters, rank ordering, pagination and pre-pagination facet counts against the shared provisional content. Locale selection applies to the source strings; the three app program views send their selected locale with each request. The mock does not provide a server, CMS, production-localised content or donation processing.

## Local API explorer

Run `pnpm api:explorer` from the repository root and open `http://127.0.0.1:4178/`. The command validates shared content and builds the mock package, then serves Swagger UI and the current `openapi.yaml` on loopback only. Port 4178 must be free; set `API_EXPLORER_PORT` to another port if needed. Stop it with Ctrl+C. Changes to content require restarting the command to rebuild the mock; refresh the page after contract changes.

Expand an operation, select **Try it out**, choose `X-Locale` (`en` or `fr`) if desired, and select **Execute**. Requests are intercepted in that browser by the same MSW handlers as the apps, not sent to an API server. A browser with service workers enabled is required; the explorer reports startup failures and the local server returns 503 if a request reaches it without the worker. Requests are limited by the UI to the local mock API. The service worker registration persists in the browser at this origin and root scope: use the dedicated port, not an origin shared with another app. The explorer and mock data are development-only and not part of app builds.

Donation requests are simulations. **Never enter real payment or personal information**: Swagger displays submitted bodies and generated curl commands, and browser tools may retain them. The documented examples use fictional data and the two test cards; sample IDs and options may differ from edited content. MSW request logging is disabled. Install Chromium with `pnpm --filter @ods-reference/playwright exec playwright install chromium`, then run `pnpm test:api-explorer` to test the UI, mock operations and worker failure handling. The test uses port 4184 and ignored Playwright results; it is separate from root unit tests.

App source may import the runtime client from `@ods-reference/api/client` only in its diagnostic page; other app runtime imports remain prohibited by the boundary checker. The apps depend on the API package at runtime for that page, and their build scripts compile the client before bundling.
