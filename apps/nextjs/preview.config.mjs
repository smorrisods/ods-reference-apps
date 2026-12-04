import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		{
			name: 'nextjs-preview-directory-redirect',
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
	],
});
