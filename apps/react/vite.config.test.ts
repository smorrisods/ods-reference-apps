// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { preview, resolveConfig } from 'vite';
import { rebaseOdsFonts } from './vite.config';

describe('ODS build font paths', () => {
	const id = '/node_modules/@ongov/ontario-design-system-component-library/dist/esm/index.js';
	const code = 'url("../../../fonts/open-sans/font.woff2")';

	it.each(['/', '/examples/react/'])('places shadow-style fonts under the %s build base', (base) => {
		expect(rebaseOdsFonts(code, id, base)).toBe(`url("${base}assets/fonts/open-sans/font.woff2")`);
	});

	it('does not rewrite unrelated modules', () => {
		expect(rebaseOdsFonts(code, '/src/other.js', '/examples/react/')).toBeUndefined();
	});

	describe('React production preview', () => {
		it.each(['/', '/examples/react', '/examples/react/'])('serves the %s base with its directory URL', async (base) => {
			const directory = await mkdtemp(join(tmpdir(), 'react-preview-test-'));
			let server: Awaited<ReturnType<typeof preview>> | undefined;
			try {
				await writeFile(join(directory, 'index.html'), 'React preview');
				server = await preview({
					base,
					build: { outDir: directory },
					preview: { host: '127.0.0.1', port: 0, strictPort: true },
					logLevel: 'silent',
				});
				const address = server.httpServer.address();
				if (!address || typeof address === 'string') throw new Error('Preview did not expose a TCP address');
				const origin = `http://127.0.0.1:${address.port}`;
				const resolvedBase = base === '/' ? base : '/examples/react/';
				expect(await (await fetch(`${origin}${resolvedBase}`)).text()).toContain('React preview');
				expect((await fetch(`${origin}${resolvedBase}`, { redirect: 'manual' })).status).toBe(200);
				if (base !== '/') {
					const redirect = await fetch(`${origin}/examples/react?sample=one%20two&x=1`, { redirect: 'manual' });
					expect(redirect.status).toBe(308);
					expect(redirect.headers.get('location')).toBe('/examples/react/?sample=one%20two&x=1');
					expect((await fetch(`${origin}/examples/react/missing.js`, { redirect: 'manual' })).status).not.toBe(308);
				}
			} finally {
				if (server)
					await new Promise<void>((resolve, reject) =>
						server.httpServer.close((error) => (error ? reject(error) : resolve())),
					);
				await rm(directory, { recursive: true });
			}
		});
	});

	it('enables font rebasing in production builds', async () => {
		const config = await resolveConfig({}, 'build', 'production');
		expect(config.plugins.some((plugin) => plugin.name === 'react-build-paths')).toBe(true);
	});

	it.each([
		['/', '/'],
		['/examples/react', '/examples/react/'],
		['/examples/react/', '/examples/react/'],
	])('resolves build base %s to %s', async (base, expected) => {
		const config = await resolveConfig({ base }, 'build', 'production');
		expect(config.base).toBe(expected);
		expect(config.env.BASE_URL).toBe(expected);
	});
});
