import SwaggerUIBundle from 'swagger-ui-dist/swagger-ui-bundle.js';
import 'swagger-ui-dist/swagger-ui.css';
import { startMockWorker } from '@ods-reference/mock-api/browser';
import './style.css';

const status = document.querySelector('#status');

try {
	const response = await fetch('/openapi.json');
	if (!response.ok) throw new Error(`Contract request failed (${response.status}).`);
	const spec = await response.json();
	await startMockWorker({
		serviceWorker: { url: '/mockServiceWorker.js' },
		onUnhandledRequest: 'error',
		quiet: true,
	});
	SwaggerUIBundle({
		spec,
		dom_id: '#swagger-ui',
		validatorUrl: null,
		persistAuthorization: false,
		requestInterceptor(request) {
			const url = new URL(request.url, window.location.href);
			if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
				throw new Error('Only local mock API requests are allowed.');
			}
			return request;
		},
	});
	status.textContent = 'Mock API ready. Requests are handled in this browser.';
} catch (error) {
	status.textContent = `Explorer could not start: ${error.message}`;
	status.setAttribute('role', 'alert');
	console.error('API explorer startup failed:', error);
}
