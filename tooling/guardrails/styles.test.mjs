import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function lint(filename, input) {
	const result = spawnSync('pnpm', ['exec', 'stylelint', '--stdin', '--stdin-filename', filename], {
		input,
		encoding: 'utf8',
	});
	if (result.error) throw result.error;
	return result;
}

test('accepts valid CSS and SCSS syntax', () => {
	for (const [filename, input] of [
		['apps/react/src/example.css', '.example { color: red; }\n'],
		['apps/angular/src/example.scss', '@use "example";\n'],
	]) {
		const result = lint(filename, input);
		assert.equal(result.status, 0, result.stdout + result.stderr);
	}
});

test('rejects unknown CSS properties and SCSS at-rules', () => {
	for (const [filename, input, rule] of [
		['apps/react/src/example.css', '.example { colr: red; }\n', 'property-no-unknown'],
		['apps/angular/src/example.scss', '@not-a-real-rule { color: red; }\n', 'scss/at-rule-no-unknown'],
	]) {
		const result = lint(filename, input);
		assert.equal(result.status, 2, result.stdout + result.stderr);
		assert.match(result.stdout + result.stderr, new RegExp(rule));
	}
});

test('accepts kebab-case and BEM class names in CSS and SCSS', () => {
	for (const filename of ['apps/react/src/example.css', 'apps/angular/src/example.scss']) {
		const result = lint(
			filename,
			'.card, .feature-card__title, .card--featured, .card__title--large { color: red; }\n',
		);
		assert.equal(result.status, 0, result.stdout + result.stderr);
	}
});

test('rejects malformed or uppercase class names in CSS and SCSS', () => {
	for (const filename of ['apps/react/src/example.css', 'apps/angular/src/example.scss']) {
		const result = lint(filename, '.Card, .card_title, .card__title__detail, .card--featured__title { color: red; }\n');
		assert.equal(result.status, 2, result.stdout + result.stderr);
		assert.equal((result.stdout + result.stderr).match(/selector-class-pattern/g)?.length, 4);
	}
});

test('ignores generated Playwright reports at any workspace depth', () => {
	for (const filename of [
		'playwright-report/trace/example.css',
		'apps/nextjs/e2e/playwright-report/docker/run/trace/example.css',
		'apps/nextjs/e2e/test-results/run/example.css',
	]) {
		const result = lint(filename, '.example { colr: red; }\n');
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.doesNotMatch(result.stdout + result.stderr, /property-no-unknown/);
	}
});
