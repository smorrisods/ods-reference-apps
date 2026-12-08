import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(new URL('../apps/nextjs/package.json', import.meta.url));
const { preview } = await import(pathToFileURL(require.resolve('vite')).href);

export async function startDemoPreview({ reactDir, nextjsDir, angularDir, port = 4175 }) {
	const site = await mkdtemp(join(tmpdir(), 'ods-reference-demos-'));
	let server;
	let ipv6Server;
	try {
		const examples = join(site, 'examples');
		await mkdir(examples);
		await cp(reactDir, join(examples, 'react'), { recursive: true });
		await cp(nextjsDir, join(examples, 'nextjs'), { recursive: true });
		await cp(angularDir, join(examples, 'angular'), { recursive: true });

		server = await preview({
			configFile: false,
			root: site,
			build: { outDir: site },
			preview: { host: '127.0.0.1', port, strictPort: true },
			plugins: [
				{
					name: 'app-preview-directory-redirect',
					configurePreviewServer(previewServer) {
						previewServer.middlewares.use((request, response, next) => {
							const url = request.url ?? '';
							const queryIndex = url.indexOf('?');
							const pathname = queryIndex < 0 ? url : url.slice(0, queryIndex);
							if (pathname !== '/examples/react' && pathname !== '/examples/nextjs' && pathname !== '/examples/angular')
								return next();
							response.writeHead(308, { Location: `${pathname}/${queryIndex < 0 ? '' : url.slice(queryIndex)}` });
							response.end();
						});
					},
				},
			],
			logLevel: 'silent',
		});
		ipv6Server = createServer(server.middlewares);
		try {
			await new Promise((resolveListen, reject) => {
				ipv6Server.once('error', reject);
				ipv6Server.listen(server.httpServer.address().port, '::1', resolveListen);
			});
		} catch (error) {
			if (error.code !== 'EAFNOSUPPORT' && error.code !== 'EADDRNOTAVAIL') throw error;
			ipv6Server = undefined;
		}
		return {
			server,
			async close() {
				try {
					await Promise.all([server.httpServer, ipv6Server].filter(Boolean).map(closeServer));
				} finally {
					await rm(site, { recursive: true });
				}
			},
		};
	} catch (error) {
		if (server?.httpServer.listening) await closeServer(server.httpServer);
		await rm(site, { recursive: true });
		throw error;
	}
}

function closeServer(server) {
	return new Promise((resolveClose, reject) => server.close((error) => (error ? reject(error) : resolveClose())));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const { server, close } = await startDemoPreview({
		reactDir: join(root, 'apps/react/dist'),
		nextjsDir: join(root, 'apps/nextjs/dist'),
		angularDir: join(root, 'apps/angular/dist/angular-proof/browser'),
	});
	console.log('React:   http://127.0.0.1:4175/examples/react/');
	console.log('Next.js: http://127.0.0.1:4175/examples/nextjs/');
	console.log('Angular: http://127.0.0.1:4175/examples/angular/');
	console.log('The demos are also available at localhost:4175.');
	console.log('Press Ctrl+C to stop.');

	await new Promise((resolveStop) => {
		process.once('SIGINT', resolveStop);
		process.once('SIGTERM', resolveStop);
		server.httpServer.once('close', resolveStop);
	});
	await close();
}
