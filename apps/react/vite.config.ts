import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export function rebaseOdsFonts(code: string, id: string, base: string) {
	if (!id.includes('/@ongov/ontario-design-system-component-library/dist/esm/')) return;
	// ODS 9.2.2 embeds document-relative font URLs in its shadow styles.
	return code.replaceAll('../../../fonts/', `${base}assets/fonts/`);
}

export default defineConfig(({ command, mode }) => {
	let base = '/';

	return {
		plugins: [
			react(),
			...(command === 'build' && mode === 'demo'
				? [
						{
							name: 'ods-demo-font-paths',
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
