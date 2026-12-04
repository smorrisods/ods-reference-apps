import { fileURLToPath } from 'node:url';
import { normalizeBasePath } from './scripts/base-path.mjs';

const staticBuild = process.env.ODS_STATIC_BUILD === '1';
const basePath = staticBuild ? normalizeBasePath(process.env.ODS_BASE_PATH ?? '') : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
	agentRules: false,
	basePath,
	env: {
		NEXT_PUBLIC_ODS_BASE_PATH: basePath,
	},
	...(staticBuild && {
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
