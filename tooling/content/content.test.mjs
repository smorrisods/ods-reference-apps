import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { validateContent } from './validate.mjs';
import { createContentModule } from '../../services/mock-api/scripts/content-module.mjs';
import { createPageCopyModule } from './page-copy-module.mjs';

const sample = JSON.parse(await readFile(new URL('../../content/data.json', import.meta.url), 'utf8'));

function expectError(content, text) {
	assert.ok(
		validateContent(content).some((error) => error.includes(text)),
		text,
	);
}

test('validates the provisional sample and permits empty page copy and no home feature', () => {
	assert.deepEqual(validateContent(sample), []);
	const content = structuredClone(sample);
	content.home.featuredProgramId = null;
	assert.deepEqual(validateContent(content), []);
});

test('requires both non-blank translations throughout the content', () => {
	const content = structuredClone(sample);
	delete content.programs[0].name.fr;
	content.locations[0].accessibility.en = '  ';
	content.pageCopy.title = { en: 'Title' };
	content.donationOptions.frequencies[0].label.fr = '';
	const errors = validateContent(content).join('\n');
	for (const expected of [
		'/programs/0/name',
		'/locations/0/accessibility/en',
		'/pageCopy/title',
		'/frequencies/0/label/fr',
	]) {
		assert.ok(errors.includes(expected), expected);
	}
});

test('rejects duplicate IDs, ambiguous slugs and invalid home or program references', () => {
	const content = structuredClone(sample);
	content.categories.push(structuredClone(content.categories[0]));
	content.programs[1].slugs.fr = content.programs[0].slugs.en;
	content.programs[0].categoryId = 'missing-category';
	content.programs[0].locationId = 'missing-location';
	content.home.featuredProgramId = 'missing-program';
	content.home.categoryIds.push('missing-category');
	const errors = validateContent(content).join('\n');
	for (const expected of [
		'/categories/1/id',
		'/programs/1/slugs/fr',
		'/programs/0/categoryId',
		'/programs/0/locationId',
		'/home/featuredProgramId',
		'/home/categoryIds/1',
	]) {
		assert.ok(errors.includes(expected), expected);
	}

	const sameProgramSlug = structuredClone(sample);
	sameProgramSlug.programs[0].slugs.fr = sameProgramSlug.programs[0].slugs.en;
	assert.deepEqual(validateContent(sameProgramSlug), []);
});

test('rejects duplicate home categories and permits only one active critical notice', () => {
	const content = structuredClone(sample);
	content.home.categoryIds.push(content.home.categoryIds[0]);
	expectError(content, '/home/categoryIds');

	content.home.categoryIds.pop();
	content.notices[0].severity = 'critical';
	content.notices.push({ ...structuredClone(content.notices[0]), id: 'another', active: false });
	assert.deepEqual(validateContent(content), []);
	content.notices[1].active = true;
	expectError(content, '/notices: at most one active critical notice');
});

test('validates program and donation fields without treating presets as a whitelist', () => {
	const content = structuredClone(sample);
	content.programs[0].cost = -1;
	content.programs[0].recommendedRank = 1.5;
	content.donationOptions.amountPresets[0] = 0;
	const errors = validateContent(content).join('\n');
	for (const expected of ['/programs/0/cost', '/programs/0/recommendedRank', '/donationOptions/amountPresets/0']) {
		assert.ok(errors.includes(expected), expected);
	}

	const fractionalCost = structuredClone(sample);
	fractionalCost.programs[0].cost = 12.5;
	fractionalCost.donationOptions.amountPresets = [];
	assert.deepEqual(validateContent(fractionalCost), []);
	fractionalCost.donationOptions.frequencies[1].value = 'one-time';
	expectError(fractionalCost, '/donationOptions/frequencies/1/value: duplicate choice');
});

test('rejects malformed or incomplete datasets instead of falling back', () => {
	expectError(null, '/: must be object');
	const content = structuredClone(sample);
	delete content.programs;
	expectError(content, "/: must have required property 'programs'");
});

test('mock build refuses invalid source content', () => {
	const content = structuredClone(sample);
	content.home.featuredProgramId = 'missing-program';
	assert.throws(() => createContentModule(content), /Refusing to build mock API with invalid shared content/);
});

test('app page-copy module includes validated bilingual copy and refuses invalid content', () => {
	const module = createPageCopyModule(sample);
	assert.match(module, /Community programs/);
	assert.match(module, /Programmes communautaires/);

	const content = structuredClone(sample);
	content.pageCopy.programTitle.fr = '';
	assert.throws(() => createPageCopyModule(content), /Refusing to build app with invalid shared content/);
});
