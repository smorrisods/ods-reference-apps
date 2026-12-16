import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export function rebaseOdsFonts(code: string, id: string, base: string) {
	if (!id.includes('/@ongov/ontario-design-system-component-library/dist/esm/')) return;
	// ODS 9.2.2 embeds document-relative font URLs in its shadow styles.
	return code.replaceAll('../../../fonts/', `${base}assets/fonts/`);
}

export default defineConfig(({ command }) => {
	let base = '/';

	return {
		plugins: [
			react(),
			{
				name: 'react-preview-directory-redirect',
				configurePreviewServer(server) {
					const base = server.config.base;
					if (base === '/' || !base.startsWith('/') || base.startsWith('//')) return;
					server.middlewares.use((request, response, next) => {
						const url = request.url ?? '';
						const queryIndex = url.indexOf('?');
						const pathname = queryIndex < 0 ? url : url.slice(0, queryIndex);
						if (pathname !== base.slice(0, -1)) return next();
						response.writeHead(308, { Location: base + (queryIndex < 0 ? '' : url.slice(queryIndex)) });
						response.end();
					});
				},
			},
			...(command === 'build'
				? [
						{
							name: 'react-build-paths',
							config(config: { base?: string }) {
								const base = config.base;
								// Vite normalizes asset paths but leaves BASE_URL without a trailing slash.
								if (base?.startsWith('/') && !base.startsWith('//') && !base.endsWith('/') && !/[?#]/.test(base)) {
									return { base: `${base}/` };
								}
							},
							configResolved(config: { base: string }) {
								base = config.base;
							},
							transform(code: string, id: string) {
								return rebaseOdsFonts(code, id, base);
							},
						},
					]
				: []),
		],
		test: {
			environment: 'jsdom',
		},
	};
});
