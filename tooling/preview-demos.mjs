import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(new URL('../apps/nextjs/package.json', import.meta.url));
const { preview } = await import(pathToFileURL(require.resolve('vite')).href);

export async function startDemoPreview({ reactDir, nextjsDir, angularDir, port = 4175 }) {
	const site = await mkdtemp(join(tmpdir(), 'ods-reference-demos-'));
	try {
		const examples = join(site, 'examples');
		await mkdir(examples);
		await cp(reactDir, join(examples, 'react'), { recursive: true });
		await cp(nextjsDir, join(examples, 'nextjs'), { recursive: true });
		await cp(angularDir, join(examples, 'angular'), { recursive: true });

		const server = await preview({
			configFile: false,
			root: site,
			build: { outDir: site },
			preview: { host: '127.0.0.1', port, strictPort: true },
			logLevel: 'silent',
		});
		return {
			server,
			async close() {
				try {
					if (server.httpServer.listening) {
						await new Promise((resolveClose, reject) =>
							server.httpServer.close((error) => (error ? reject(error) : resolveClose())),
						);
					}
				} finally {
					await rm(site, { recursive: true });
				}
			},
		};
	} catch (error) {
		await rm(site, { recursive: true });
		throw error;
	}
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
	console.log('Press Ctrl+C to stop.');

	await new Promise((resolveStop) => {
		process.once('SIGINT', resolveStop);
		process.once('SIGTERM', resolveStop);
		server.httpServer.once('close', resolveStop);
	});
	await close();
}
