// Prototype source boundaries with element rules; package ownership and API exports stay separate.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import typescriptParser from '@typescript-eslint/parser';
import boundaries from 'eslint-plugin-boundaries';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const boundaryRules = {
	'boundaries/dependencies': [
		'error',
		{
			default: 'allow',
			checkAllOrigins: true,
			checkUnknownLocals: true,
			// Default-allow keeps ordinary imports valid; policies below name forbidden edges.
			policies: [
				{
					from: { element: { type: 'app' } },
					disallow: { to: { element: { type: 'app' } } },
					message: 'Apps cannot import from other apps.',
				},
				{
					from: { element: { type: 'app', captured: { package: 'react' } } },
					disallow: {
						to: { module: { origin: 'external', source: ['@ods-reference/angular', '@ods-reference/nextjs'] } },
					},
					message: 'Apps cannot import from other apps.',
				},
				{
					from: { element: { type: 'app', captured: { package: 'angular' } } },
					disallow: {
						to: { module: { origin: 'external', source: ['@ods-reference/react', '@ods-reference/nextjs'] } },
					},
					message: 'Apps cannot import from other apps.',
				},
				{
					from: { element: { type: 'app', captured: { package: 'nextjs' } } },
					disallow: {
						to: { module: { origin: 'external', source: ['@ods-reference/angular', '@ods-reference/react'] } },
					},
					message: 'Apps cannot import from other apps.',
				},
				{
					from: { element: { type: 'app' } },
					disallow: {
						to: [
							{ element: { type: 'service', captured: { package: 'mock-api' } } },
							{ module: { origin: 'external', source: '@ods-reference/mock-api' } },
						],
					},
					message: 'Apps cannot import the mock API.',
				},
				{
					from: { element: { type: 'service' } },
					disallow: {
						to: [
							{ element: { type: 'app' } },
							{
								module: {
									origin: 'external',
									source: ['@ods-reference/angular', '@ods-reference/nextjs', '@ods-reference/react'],
								},
							},
						],
					},
					message: 'Services cannot import apps.',
				},
				{
					from: { element: { type: 'service', captured: { package: 'api' } } },
					disallow: {
						to: [
							{ element: { type: 'service', captured: { package: 'mock-api' } } },
							{ module: { origin: 'external', source: '@ods-reference/mock-api' } },
						],
					},
					message: 'The API contract cannot import the mock API.',
				},
				{
					from: { element: { type: 'service' } },
					disallow: {
						to: {
							module: {
								origin: 'external',
								source: [
									'react',
									'react-dom',
									'next',
									'@angular/*',
									'@types/react',
									'@types/react-dom',
									'@types/next',
									'@ongov/ontario-design-system*',
								],
							},
						},
					},
					message: 'Services cannot import UI framework or ODS packages.',
				},
				{
					from: { element: { type: 'app' } },
					to: [
						{ element: { type: 'service', captured: { package: 'api' } } },
						{ module: { origin: 'external', source: '@ods-reference/api' } },
					],
					disallow: { dependency: { kind: 'value' } },
					message: 'Apps may import the API contract only as types.',
				},
				{
					from: {
						element: { type: 'app', captured: { package: ['react', 'nextjs', 'angular'] } },
						file: { categories: ['api-diagnostic', 'api-client'] },
					},
					to: [
						{
							element: {
								type: 'service',
								captured: { package: 'api' },
								fileInternalPath: 'dist/client.js',
							},
						},
						{
							element: {
								type: 'service',
								captured: { package: 'api' },
								fileInternalPath: 'dist/client.d.ts',
							},
						},
						{ module: { origin: 'external', source: '@ods-reference/api', internalPath: 'client' } },
					],
					allow: { dependency: { kind: 'value' } },
					message: 'Only API diagnostic pages and app API client services may use the typed API client.',
				},
				{
					from: {
						element: { type: 'app', captured: { package: ['react', 'nextjs', 'angular'] } },
						file: { categories: 'mock-bootstrap' },
					},
					to: [
						{
							element: {
								type: 'service',
								captured: { package: 'mock-api' },
								fileInternalPath: 'dist/browser.d.ts',
							},
						},
						{
							module: {
								origin: 'external',
								source: '@ods-reference/mock-api',
								internalPath: 'browser',
							},
						},
					],
					allow: { dependency: { kind: 'value' } },
					message: 'Only app mock bootstraps may import the browser mock helper.',
				},
				{
					from: {
						element: { type: 'app', captured: { package: ['react', 'nextjs', 'angular'] } },
						file: { categories: 'test' },
					},
					to: [
						{
							element: {
								type: 'service',
								captured: { package: 'mock-api' },
								fileInternalPath: 'dist/testing.d.ts',
							},
						},
						{
							module: {
								origin: 'external',
								source: '@ods-reference/mock-api',
								internalPath: 'testing',
							},
						},
					],
					allow: { dependency: { kind: 'value' } },
					message: 'App tests may import the mock test helper.',
				},
			],
		},
	],
};

const sourceConfig = {
	files: [
		'apps/**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
		'services/**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
		'tooling/guardrails/fixtures/apps/**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
		'tooling/guardrails/fixtures/services/**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
	],
	languageOptions: {
		parser: typescriptParser,
		parserOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			ecmaFeatures: { jsx: true },
		},
	},
	plugins: { boundaries },
	settings: {
		'boundaries/root-path': repositoryRoot,
		'boundaries/elements': [
			{ type: 'app', pattern: 'apps/*', capture: ['package'] },
			{ type: 'service', pattern: 'services/*', capture: ['package'] },
			{ type: 'app', pattern: 'tooling/guardrails/fixtures/apps/*', capture: ['package'] },
			{ type: 'service', pattern: 'tooling/guardrails/fixtures/services/*', capture: ['package'] },
		],
		'boundaries/files': [
			{ pattern: 'apps/react/src/mocks/browser.ts', category: 'mock-bootstrap' },
			{ pattern: 'apps/react/src/**/*.test.{ts,tsx}', category: 'test' },
			{ pattern: 'apps/nextjs/src/mocks/browser.ts', category: 'mock-bootstrap' },
			{ pattern: 'apps/nextjs/src/**/*.test.{ts,tsx}', category: 'test' },
			{ pattern: 'apps/angular/src/mocks/setup.ts', category: 'mock-bootstrap' },
			{ pattern: 'apps/react/src/ApiDiagnostics.tsx', category: 'api-diagnostic' },
			{ pattern: 'apps/nextjs/src/app/api-diagnostics.tsx', category: 'api-diagnostic' },
			{ pattern: 'apps/angular/src/app/api-diagnostics.ts', category: 'api-diagnostic' },
			{ pattern: 'apps/angular/src/app/core/api/*.ts', category: 'api-client' },
			{ pattern: 'apps/angular/src/**/*.spec.ts', category: 'test' },
		],
		'import/resolver': {
			typescript: {
				alwaysTryTypes: true,
				project: ['apps/*/tsconfig.json', 'tooling/guardrails/fixtures/apps/*/tsconfig.json'],
				noWarnOnMultipleProjects: true,
			},
		},
	},
	rules: boundaryRules,
};

export const boundaryLintConfig = sourceConfig;

export default [sourceConfig];
