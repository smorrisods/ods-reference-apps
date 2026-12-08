import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const adminDirectory = fileURLToPath(new URL('../../content/admin/', import.meta.url));
const routes = new Map([
	['/admin/index.html', { path: resolve(adminDirectory, 'index.html'), contentType: 'text/html; charset=utf-8' }],
	[
		'/admin/config.yml',
		{ path: resolve(adminDirectory, 'config.yml'), contentType: 'application/yaml; charset=utf-8' },
	],
]);

export function createEditorServer() {
	return createServer(async (request, response) => {
		response.setHeader('X-Content-Type-Options', 'nosniff');
		response.setHeader('Cache-Control', 'no-store');
		response.setHeader('Referrer-Policy', 'no-referrer');

		if (request.method !== 'GET' && request.method !== 'HEAD') {
			response.writeHead(405, { Allow: 'GET, HEAD' }).end();
			return;
		}

		let pathname;
		try {
			pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
		} catch {
			response.writeHead(400).end();
			return;
		}
		if (pathname === '/' || pathname === '/admin/') {
			response.writeHead(302, { Location: '/admin/index.html' }).end();
			return;
		}

		const route = routes.get(pathname);
		if (!route) {
			response.writeHead(404).end();
			return;
		}

		try {
			const body = await readFile(route.path);
			response.writeHead(200, { 'Content-Type': route.contentType });
			response.end(request.method === 'HEAD' ? undefined : body);
		} catch (error) {
			console.error(`Cannot serve ${pathname}: ${error.message}`);
			response.writeHead(500).end();
		}
	});
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const port = Number(process.env.CONTENT_EDITOR_PORT ?? 4177);
	if (!Number.isInteger(port) || port < 1 || port > 65535) {
		throw new Error('CONTENT_EDITOR_PORT must be an integer from 1 to 65535.');
	}
	const server = createEditorServer();
	server.listen(port, '127.0.0.1', () => {
		console.log(`Local Sveltia editor: http://127.0.0.1:${port}/admin/index.html`);
		console.log('Open the page in a Chromium-based browser and choose the repository root when prompted.');
		console.log('The editor server serves only the local admin page and its configuration.');
		console.log('After saving image metadata, run pnpm content:sync-assets and review the changes.');
	});
}
