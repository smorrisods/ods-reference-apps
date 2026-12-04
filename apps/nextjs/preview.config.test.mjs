// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { describe, expect, it } from 'vitest';

describe('Next.js static preview', () => {
	it.each(['/', '/examples/nextjs', '/examples/nextjs/'])('serves the %s base', async (base) => {
		const directory = await mkdtemp(join(tmpdir(), 'next-preview-test-'));
		let server;
		try {
			await writeFile(join(directory, 'index.html'), 'Next.js preview');
			server = await preview({
				configFile: fileURLToPath(new URL('./preview.config.mjs', import.meta.url)),
				base,
				build: { outDir: directory },
				preview: { host: '127.0.0.1', port: 0, strictPort: true },
				logLevel: 'silent',
			});
			const address = server.httpServer.address();
			if (!address || typeof address === 'string') throw new Error('Preview did not expose a TCP address');
			const origin = `http://127.0.0.1:${address.port}`;
			const resolvedBase = base === '/' ? base : '/examples/nextjs/';
			expect((await fetch(`${origin}${resolvedBase}`, { redirect: 'manual' })).status).toBe(200);
			expect(await (await fetch(`${origin}${resolvedBase}`)).text()).toContain('Next.js preview');
			if (base !== '/') {
				const redirect = await fetch(`${origin}/examples/nextjs?sample=one%20two&x=1`, { redirect: 'manual' });
				expect(redirect.status).toBe(308);
				expect(redirect.headers.get('location')).toBe('/examples/nextjs/?sample=one%20two&x=1');
				expect((await fetch(`${origin}/examples/nextjs/missing.js`, { redirect: 'manual' })).status).not.toBe(308);
			}
		} finally {
			if (server)
				await new Promise((resolve, reject) => server.httpServer.close((error) => (error ? reject(error) : resolve())));
			await rm(directory, { recursive: true });
		}
	});
});
