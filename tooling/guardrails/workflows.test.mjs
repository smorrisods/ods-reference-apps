import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const workflow = (name) => parse(read(`.github/workflows/${name}.yml`));

test('CI and Pages run the same tests before deployment', () => {
	const ci = workflow('ci');
	const pages = workflow('pages');
	assert.ok(Object.hasOwn(ci.on, 'pull_request'));
	assert.deepEqual(ci.on.push.branches, ['main']);
	assert.ok(Object.hasOwn(pages.on, 'workflow_dispatch'));
	for (const caller of [ci, pages]) {
		assert.equal(caller.jobs.tests.uses, './.github/workflows/tests.yml');
		assert.equal(caller.jobs.tests.permissions.contents, 'read');
		assert.equal(caller.jobs.tests.permissions.checks, 'write');
	}
	assert.deepEqual(pages.jobs.deploy.needs, ['build', 'tests']);
});

test('browser jobs run each app and mode in the pinned container and preserve reports', () => {
	const tests = workflow('tests');
	const browser = tests.jobs.browser;
	assert.ok(Object.hasOwn(tests.on, 'workflow_call'));
	assert.equal(browser['runs-on'], 'ubuntu-latest');
	assert.deepEqual(browser.strategy.matrix.app, ['react', 'nextjs', 'angular']);
	assert.deepEqual(browser.strategy.matrix.mode, ['e2e', 'vrt']);
	assert.equal(browser.strategy['fail-fast'], false);
	const image = read('.devcontainer/Dockerfile').match(/^FROM (\S+) AS playwright/m)?.[1];
	assert.ok(image);
	assert.equal(browser.container.image, image);
	for (const app of browser.strategy.matrix.app) {
		const pkg = JSON.parse(read(`apps/${app}/package.json`));
		assert.ok(image.includes(`v${pkg.devDependencies['@playwright/test']}-noble@sha256:`));
		assert.ok(pkg.scripts['test:e2e']);
		assert.ok(pkg.scripts['test:vrt']);
	}
	const run = browser.steps.find((step) => step.name === 'Run app browser tests');
	assert.equal(run.run, 'pnpm --filter "@ods-reference/$APP" "test:$MODE"');
	const upload = browser.steps.find((step) => step.uses === 'actions/upload-artifact@v4');
	assert.match(upload.if, /!cancelled\(\)/);
	assert.match(upload.with.path, /e2e\/test-results\//);
	assert.match(upload.with.path, /e2e\/playwright-report\//);
	const report = browser.steps.find((step) => step.name === 'Publish JUnit check');
	assert.match(report.if, /head\.repo\.full_name == github\.repository/);
	assert.match(report.if, /dependabot/);
	assert.equal(report.with.reporter, 'java-junit');
	assert.equal(report.with['use-actions-summary'], false);
	const summary = browser.steps.find((step) => step.name === 'Summarise JUnit for read-only pull requests');
	assert.equal(summary.uses, 'dorny/test-reporter@v2');
	assert.match(summary.if, /head\.repo\.full_name != github\.repository/);
	assert.equal(summary.with['use-actions-summary'], true);
	assert.equal(summary.with['fail-on-error'], false);
});

test('unit jobs cover each package and workspace-level checks independently', () => {
	const unit = workflow('tests').jobs.unit;
	assert.deepEqual(unit.strategy.matrix.scope, ['root', 'react', 'nextjs', 'angular', 'api', 'mock-api']);
	assert.equal(unit.strategy['fail-fast'], false);
	assert.match(unit.steps.find((step) => step.name === 'Run package unit tests').run, /test:unit/);
	assert.match(unit.steps.find((step) => step.name === 'Run workspace checks').run, /test:workflows/);
});
