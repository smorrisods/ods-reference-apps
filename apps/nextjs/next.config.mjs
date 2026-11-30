import { fileURLToPath } from 'node:url';

const demo = process.env.ODS_DEMO_BUILD === '1';
const basePath = demo ? (process.env.ODS_DEMO_BASE_PATH ?? '') : '';

if (
	basePath &&
	(!basePath.startsWith('/') ||
		basePath.endsWith('/') ||
		basePath.includes('?') ||
		basePath.includes('#') ||
		basePath
			.slice(1)
			.split('/')
			.some((segment) => !/^[a-zA-Z0-9._~-]+$/.test(segment) || segment === '.' || segment === '..'))
) {
	throw new Error('The demo base path must use URL-safe path segments, start with /, and have no trailing slash.');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
	agentRules: false,
	basePath,
	env: {
		NEXT_PUBLIC_ODS_DEMO: demo ? '1' : '0',
		NEXT_PUBLIC_ODS_BASE_PATH: basePath,
	},
	...(demo && {
		output: 'export',
		distDir: 'dist',
		webpack(config, { isServer }) {
			if (isServer) {
				// MSW's browser entry cannot be resolved by the server compiler.
				config.resolve.alias['@ods-reference/mock-api/browser$'] = fileURLToPath(
					new URL('./scripts/browser-only-mock.mjs', import.meta.url),
				);
			}
			config.module.rules.push({
				enforce: 'pre',
				include: [
					/[\\/]@ongov[\\/]ontario-design-system-component-library[\\/]dist[\\/]esm[\\/]/,
					/[\\/]@ongov[\\/]ontario-design-system-component-library-react[\\/]dist[\\/]styles[\\/]theme\.css$/,
				],
				use: {
					loader: fileURLToPath(new URL('./scripts/ods-demo-assets.cjs', import.meta.url)),
					options: { basePath },
				},
			});
			return config;
		},
	}),
};

export default nextConfig;
