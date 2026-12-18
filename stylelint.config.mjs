export default {
	extends: ['stylelint-config-standard'],
	overrides: [
		{
			files: ['**/*.scss'],
			extends: ['stylelint-config-standard-scss'],
		},
		{
			files: ['**/*.{css,scss}'],
			rules: {
				'selector-class-pattern': [
					'^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$',
					{ message: 'Expected a kebab-case or BEM class name' },
				],
			},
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
		'**/playwright-report/**',
		'**/test-results/**',
	],
};
