export default {
	extends: ['stylelint-config-standard'],
	overrides: [
		{
			files: ['**/*.scss'],
			extends: ['stylelint-config-standard-scss'],
		},
	],
	ignoreFiles: [
		'**/node_modules/**',
		'**/dist/**',
		'**/build/**',
		'**/coverage/**',
		'**/.next/**',
		'**/.angular/**',
		'**/.pnpm-store/**',
		'apps/*/public/assets/**',
		'playwright-report/**',
		'test-results/**',
	],
};
