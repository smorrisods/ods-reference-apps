# API contract and client

`@ods-reference/api` defines the OpenAPI 3.1 contract in `openapi.yaml` and exports generated TypeScript types and a typed client. It is not a running server. The shared MSW package currently implements only the unfiltered, English program-list proof response; other operations, filtering, translations and donation processing are not implemented.

Program `cost` is a non-negative number of Canadian dollars, including fractional amounts; it is distinct from whole-dollar donation amounts.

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

`baseUrl`, `fetch` and `locale` are optional client options. The client sends its configured `X-Locale` on every request, including POST, defaulting to `en`; create another client to use `fr`. Its configured locale takes precedence over per-request header values. Other clients may omit the header for English; unsupported values return 400. Program slugs identify resources independently of the response language. Cacheable localised responses must include `X-Locale` in `Vary`. The current mock does not implement locale selection or this cache behaviour.

Non-2xx responses are returned as `error` with the original `response`; network failures reject. The client supplies TypeScript types, not runtime response validation. The app/service boundary checker currently permits only type imports from the API in app source; app adoption of the runtime client needs a separate boundary decision.

The donation contract is simulation only. Never use real payment information. The only test card numbers specified are `4242 4242 4242 4242` for success and `4000 0000 0000 0000` for decline; valid unexpired expiry and a 3–4 digit security code are also required. Payment details must never be persisted, logged or echoed in responses. The contract does not itself enforce these rules: no donation handler exists yet.
