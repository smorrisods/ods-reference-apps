import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from '../src/generated/openapi.js';

export function createApiClient(
	options: Pick<ClientOptions, 'baseUrl' | 'fetch'> & { locale?: components['parameters']['Locale'] } = {},
) {
	const { locale = 'en', ...clientOptions } = options;
	const client = createClient<paths>(clientOptions);
	client.use({
		onRequest({ request }) {
			request.headers.set('X-Locale', locale);
			return request;
		},
	});
	return client;
}
