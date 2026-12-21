// Probe the plugin's coverage and record the API-export rule it cannot replace by itself.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { Linter } from 'eslint';
import { boundaryLintConfig } from '../../eslint.config.mjs';

const fixturesRoot = resolve('tooling/guardrails/fixtures');
const reactFile = resolve(fixturesRoot, 'apps/react/src/source.ts');
const reactDiagnosticsFile = resolve('apps/react/src/ApiDiagnostics.tsx');
const nextDiagnosticsFile = resolve('apps/nextjs/src/app/api-diagnostics.tsx');
const angularDiagnosticsFile = resolve('apps/angular/src/app/api-diagnostics.ts');
const angularApiClientFile = resolve('apps/angular/src/app/core/api/api-client.service.ts');
const reactMockBootstrapFile = resolve('apps/react/src/mocks/browser.ts');
const reactTestFile = resolve('apps/react/src/App.test.tsx');
const nextMockBootstrapFile = resolve('apps/nextjs/src/mocks/browser.ts');
const nextTestFile = resolve('apps/nextjs/src/app/program-list.test.tsx');
const nextSourceFile = resolve('apps/nextjs/src/app/program-list.tsx');
const angularMockBootstrapFile = resolve('apps/angular/src/mocks/setup.ts');
const angularTestFile = resolve('apps/angular/src/app/app.spec.ts');
const angularSourceFile = resolve('apps/angular/src/app/app.ts');
const apiFile = resolve(fixturesRoot, 'services/api/src/internal.ts');
const linter = new Linter();

function lint(source, filename = reactFile) {
	return linter.verify(source, boundaryLintConfig, { filename }).map((message) => message.message);
}

test('eslint-plugin-boundaries rejects app-to-app, app-to-mock, service-to-app and framework imports', () => {
	assert.match(lint(`import '../../angular/src/target';`)[0], /Apps cannot import from other apps\./);
	assert.match(lint(`import '@ods-reference/angular';`)[0], /Apps cannot import from other apps\./);
	assert.match(lint(`import '@ods-reference/mock-api/handlers';`)[0], /Apps cannot import the mock API\./);
	assert.match(lint(`import '@ods-reference/react';`, apiFile)[0], /Services cannot import apps\./);
	assert.match(
		lint(`import 'react/jsx-runtime';`, apiFile)[0],
		/Services cannot import UI framework or ODS packages\./,
	);
});

test('only app mock bootstraps and tests may import their matching mock helpers', () => {
	assert.deepEqual(lint(`import '@ods-reference/mock-api/browser';`, reactMockBootstrapFile), []);
	assert.deepEqual(lint(`import '@ods-reference/mock-api/testing';`, reactTestFile), []);
	assert.match(lint(`import '@ods-reference/mock-api/testing';`)[0], /Apps cannot import the mock API\./);
	assert.match(
		lint(`import '@ods-reference/mock-api/browser';`, reactTestFile)[0],
		/Apps cannot import the mock API\./,
	);
	assert.deepEqual(lint(`import '@ods-reference/mock-api/browser';`, nextMockBootstrapFile), []);
	assert.deepEqual(lint(`import '@ods-reference/mock-api/testing';`, nextTestFile), []);
	assert.match(
		lint(`import '@ods-reference/mock-api/browser';`, nextSourceFile)[0],
		/Apps cannot import the mock API\./,
	);
	assert.match(
		lint(`import '@ods-reference/mock-api/testing';`, nextMockBootstrapFile)[0],
		/Apps cannot import the mock API\./,
	);
	assert.match(lint(`import '@ods-reference/mock-api/browser';`, nextTestFile)[0], /Apps cannot import the mock API\./);
	assert.deepEqual(lint(`import '@ods-reference/mock-api/browser';`, angularMockBootstrapFile), []);
	assert.deepEqual(lint(`import '@ods-reference/mock-api/testing';`, angularTestFile), []);
	assert.match(
		lint(`import '@ods-reference/mock-api/browser';`, angularSourceFile)[0],
		/Apps cannot import the mock API\./,
	);
	assert.match(
		lint(`import '@ods-reference/mock-api/testing';`, angularMockBootstrapFile)[0],
		/Apps cannot import the mock API\./,
	);
	assert.match(
		lint(`import '@ods-reference/mock-api/browser';`, angularTestFile)[0],
		/Apps cannot import the mock API\./,
	);
});

test('eslint-plugin-boundaries allows same-app imports and type-only API imports', () => {
	assert.deepEqual(lint(`import './source';`), []);
	assert.deepEqual(lint(`import type { Contract } from '@ods-reference/api';`), []);
});

test('eslint-plugin-boundaries rejects runtime API imports', () => {
	assert.match(
		lint(`import { createApi } from '@ods-reference/api';`)[0],
		/Apps may import the API contract only as types\./,
	);
	assert.match(
		lint(`import { createApiClient } from '@ods-reference/api/client';`)[0],
		/Apps may import the API contract only as types\./,
	);
});

test('only app diagnostic pages and API client services may import the runtime API client', () => {
	const importClient = `import { createApiClient } from '@ods-reference/api/client';`;
	assert.deepEqual(lint(importClient, reactDiagnosticsFile), []);
	assert.deepEqual(lint(importClient, nextDiagnosticsFile), []);
	assert.deepEqual(lint(importClient, angularDiagnosticsFile), []);
	assert.deepEqual(lint(importClient, angularApiClientFile), []);
	assert.match(lint(importClient, reactFile)[0], /Apps may import the API contract only as types\./);
});

test('TypeScript path aliases resolve to the owning app element', () => {
	assert.match(lint(`import '@app-angular/target';`)[0], /Apps cannot import from other apps\./);
});

test('plugin boundaries do not enforce which API files are publicly exported', () => {
	assert.deepEqual(lint(`import type { ApiContract } from '@ods-reference/api/undeclared';`), []);
	assert.deepEqual(lint(`import type { InternalApiType } from '@api-internal/internal';`), []);
});
