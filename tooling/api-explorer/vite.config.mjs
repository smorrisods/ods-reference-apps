import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { parse } from 'yaml';

const root = fileURLToPath(new URL('.', import.meta.url));
const contract = new URL('../../services/api/openapi.yaml', import.meta.url);
const mockRequire = createRequire(new URL('../../services/mock-api/package.json', import.meta.url));
const worker = mockRequire.resolve('msw/mockServiceWorker.js');
const port = Number(process.env.API_EXPLORER_PORT ?? 4178);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('API_EXPLORER_PORT must be a valid port.');

export default defineConfig({
	root,
	server: { host: '127.0.0.1', port, strictPort: true },
	plugins: [
		{
			name: 'local-api-explorer',
			configureServer(server) {
				server.middlewares.use(async (request, response, next) => {
					const pathname = new URL(request.url, 'http://localhost').pathname;
					if (pathname.startsWith('/api/')) {
						response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
						response.end(JSON.stringify({ error: 'Mock worker unavailable; no API request was processed.' }));
						return;
					}
					if (pathname !== '/openapi.json' && pathname !== '/mockServiceWorker.js') return next();
					if (request.method !== 'GET' && request.method !== 'HEAD') {
						response.writeHead(405, { Allow: 'GET, HEAD' }).end();
						return;
					}
					try {
						const body =
							pathname === '/openapi.json'
								? JSON.stringify({ ...parse(await readFile(contract, 'utf8')), servers: [{ url: '/api' }] })
								: await readFile(worker);
						response.writeHead(200, {
							'Content-Type': pathname === '/openapi.json' ? 'application/json' : 'text/javascript',
							'Cache-Control': 'no-store',
							'X-Content-Type-Options': 'nosniff',
						});
						response.end(request.method === 'HEAD' ? undefined : body);
					} catch (error) {
						console.error(`Cannot serve ${pathname}: ${error.message}`);
						response.writeHead(500).end();
					}
				});
			},
		},
	],
});
