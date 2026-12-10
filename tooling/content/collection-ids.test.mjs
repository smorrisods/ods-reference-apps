import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fixture from '../../services/mock-api/test/fixtures/content.mjs';
import {
	applyCollectionIdChange,
	collections,
	planCollectionIdChange,
	recoverCollectionIdChange,
} from './collection-ids.mjs';
import { contentSections, loadContent } from './load-content.mjs';
import { validateContent } from './validate.mjs';
import { contractChoices } from './contract-choices.mjs';

const execFileAsync = promisify(execFile);

test('content schema enums remain aligned with the OpenAPI contract', async () => {
	const schema = JSON.parse(await fs.readFile(new URL('./schema.json', import.meta.url), 'utf8'));
	for (const [key, values] of Object.entries(contractChoices)) {
		assert.deepEqual(schema.properties.filters.properties[key].items.allOf[1].properties.value.enum, values);
	}
	assert.deepEqual(schema.definitions.program.properties.availability.enum, contractChoices.availability);
	const weekly = schema.definitions.schedule.oneOf.find(({ properties }) => properties.type.const === 'weekly');
	assert.deepEqual(weekly.properties.days.items.enum, contractChoices.days);
});

async function setup(run) {
	const directory = await fs.mkdtemp(join(tmpdir(), 'ods-audiences-'));
	try {
		const pageCopy = { ...fixture.pageCopy };
		for (const [file, key] of Object.entries(contentSections)) {
			const value =
				key === 'apiDiagnostics'
					? { en: 'Diagnostics', fr: 'Diagnostics' }
					: key === 'pageCopy'
						? pageCopy
						: fixture[key];
			await fs.writeFile(join(directory, file), JSON.stringify({ [key]: value }));
		}
		await run(directory);
	} finally {
		await fs.rm(directory, { recursive: true, force: true });
	}
}

test('requires complete OpenAPI facets and unique, known audience references', () => {
	for (const [key, values] of Object.entries(contractChoices)) {
		const content = structuredClone(fixture);
		content.filters[key] = content.filters[key].filter(({ value }) => value !== values.at(-1));
		assert.ok(validateContent(content).some((error) => error.includes(key)));
		content.filters[key] = structuredClone(fixture.filters[key]);
		content.filters[key][0].value = 'unknown';
		assert.ok(validateContent(content).some((error) => error.includes(key)));
	}
	const content = structuredClone(fixture);
	content.programs[0].audience = ['missing'];
	assert.match(validateContent(content).join('\n'), /unknown audience missing/);
	content.programs[0].audience = ['all-ages', 'all-ages'];
	assert.match(validateContent(content).join('\n'), /duplicate audience reference/);
	content.filters.audiences.push(structuredClone(content.filters.audiences[0]));
	assert.match(validateContent(content).join('\n'), /duplicate choice/);
});

test('previews without writes and applies audience renames and additions losslessly', async () => {
	await setup(async (directory) => {
		const before = await loadContent(directory);
		const plan = await planCollectionIdChange('audiences', 'rename', ['all-ages', 'families'], directory);
		assert.deepEqual(
			plan.affected,
			fixture.programs.map((_, index) => `/programs/${index}/audience/0`),
		);
		assert.deepEqual((await loadContent(directory)).content, before.content);
		await assert.rejects(applyCollectionIdChange(plan, 'wrong-token'), /Preview token/);
		await fs.chmod(join(directory, 'filters.json'), 0o600);
		await applyCollectionIdChange(plan, plan.token);
		assert.equal((await fs.stat(join(directory, 'filters.json'))).mode & 0o777, 0o600);
		const expected = structuredClone(before.content);
		expected.filters.audiences[0].value = 'families';
		for (const program of expected.programs) program.audience = ['families'];
		assert.deepEqual((await loadContent(directory)).content, expected);
		const add = await planCollectionIdChange('audiences', 'add', ['adults', 'Adults', 'Adultes'], directory);
		await applyCollectionIdChange(add, add.token);
		expected.filters.audiences.push({ value: 'adults', label: { en: 'Adults', fr: 'Adultes' } });
		assert.deepEqual((await loadContent(directory)).content, expected);
	});
});

test('rejects ID conflicts, invalid changes and stale previews including label-only edits', async () => {
	await setup(async (directory) => {
		await assert.rejects(
			planCollectionIdChange('audiences', 'rename', ['missing', 'families'], directory),
			/Unknown audiences ID/,
		);
		await assert.rejects(
			planCollectionIdChange('audiences', 'rename', ['all-ages', 'all-ages'], directory),
			/already exists/,
		);
		await assert.rejects(
			planCollectionIdChange('audiences', 'add', ['all-ages', 'All', 'Tous'], directory),
			/already exists/,
		);
		await assert.rejects(
			planCollectionIdChange('audiences', 'add', ['invalid id', 'All', 'Tous'], directory),
			/lowercase/,
		);
		await assert.rejects(
			planCollectionIdChange('audiences', 'add', ['adults', '', 'Adultes'], directory),
			/Invalid audiences change/,
		);
		const plan = await planCollectionIdChange('audiences', 'rename', ['all-ages', 'families'], directory);
		const file = join(directory, 'filters.json');
		const changed = JSON.parse(await fs.readFile(file, 'utf8'));
		changed.filters.audiences[0].label.en = 'Everyone';
		await fs.writeFile(file, JSON.stringify(changed));
		await assert.rejects(applyCollectionIdChange(plan, plan.token), /changed during/);
		const fresh = await planCollectionIdChange('audiences', 'rename', ['all-ages', 'families'], directory);
		await assert.rejects(applyCollectionIdChange(fresh, plan.token), /Preview token/);
		assert.equal((await loadContent(directory)).content.filters.audiences[0].label.en, 'Everyone');
	});
});

test('rolls back both files after a write failure without leaving partial content', async () => {
	await setup(async (directory) => {
		const before = await loadContent(directory);
		const plan = await planCollectionIdChange('audiences', 'rename', ['all-ages', 'families'], directory);
		let failed = false;
		const io = {
			...fs,
			rename: async (from, to) => {
				if (to === join(directory, 'programs.json') && !failed) {
					failed = true;
					throw new Error('Simulated disk failure');
				}
				return fs.rename(from, to);
			},
		};
		await assert.rejects(applyCollectionIdChange(plan, plan.token, io), /Simulated disk failure/);
		for (const [file, original] of before.snapshots) assert.equal(await fs.readFile(file, 'utf8'), original);
		assert.deepEqual((await loadContent(directory)).content, before.content);
	});
});

test('retains a recovery journal and blocks builds when external edits prevent rollback', async () => {
	await setup(async (directory) => {
		const plan = await planCollectionIdChange('audiences', 'rename', ['all-ages', 'families'], directory);
		const filters = join(directory, 'filters.json');
		const external = JSON.parse(plan.changes[0].output);
		external.filters.audiences[0].label.en = 'External edit';
		const io = {
			...fs,
			rename: async (from, to) => {
				if (to === join(directory, 'programs.json')) {
					await fs.writeFile(filters, JSON.stringify(external));
					throw new Error('Simulated concurrent edit and disk failure');
				}
				return fs.rename(from, to);
			},
		};
		await assert.rejects(applyCollectionIdChange(plan, plan.token, io), /recovery required/);
		assert.equal(JSON.parse(await fs.readFile(filters, 'utf8')).filters.audiences[0].label.en, 'External edit');
		await assert.rejects(loadContent(directory), /needs recovery/);
		await assert.rejects(recoverCollectionIdChange(directory), /external changes/);
		await fs.writeFile(filters, plan.changes[0].output);
		await recoverCollectionIdChange(directory);
		assert.equal((await loadContent(directory)).content.filters.audiences[0].value, 'all-ages');
	});
});

test('does not recover a live migration or overwrite its lock', async () => {
	await setup(async (directory) => {
		const plan = await planCollectionIdChange('audiences', 'add', ['adults', 'Adults', 'Adultes'], directory);
		await fs.writeFile(join(directory, '.collection-ids-migration.lock'), JSON.stringify({ pid: process.pid }));
		await assert.rejects(applyCollectionIdChange(plan, plan.token), /EEXIST/);
		await assert.rejects(recoverCollectionIdChange(directory), /may still be running/);
	});
});

test('CLI requires a current preview token before changing source files', async () => {
	await setup(async (directory) => {
		const root = join(directory, 'repo');
		const content = join(root, 'content');
		const tooling = join(root, 'tooling/content');
		await fs.mkdir(content, { recursive: true });
		await fs.mkdir(tooling, { recursive: true });
		await fs.mkdir(join(root, 'services/api'), { recursive: true });
		await fs.symlink(new URL('../../node_modules', import.meta.url), join(root, 'node_modules'), 'dir');
		for (const file of Object.keys(contentSections)) await fs.copyFile(join(directory, file), join(content, file));
		for (const file of [
			'collection-ids.mjs',
			'load-content.mjs',
			'validate.mjs',
			'contract-choices.mjs',
			'schema.json',
		]) {
			await fs.copyFile(new URL(`./${file}`, import.meta.url), join(tooling, file));
		}
		await fs.copyFile(
			new URL('../../services/api/openapi.yaml', import.meta.url),
			join(root, 'services/api/openapi.yaml'),
		);
		const script = await fs.realpath(join(tooling, 'collection-ids.mjs'));
		const before = await loadContent(content);
		const preview = await execFileAsync(process.execPath, [
			script,
			'--preview',
			'rename',
			'audiences',
			'all-ages',
			'families',
		]);
		const token = preview.stdout.match(/Preview token: ([a-f0-9]{64})/)[1];
		assert.match(preview.stdout, /No changes written/);
		assert.deepEqual((await loadContent(content)).content, before.content);
		await assert.rejects(
			execFileAsync(process.execPath, [script, '--apply', 'wrong', 'rename', 'audiences', 'all-ages', 'families']),
			/Preview token/,
		);
		await execFileAsync(process.execPath, [script, '--apply', token, 'rename', 'audiences', 'all-ages', 'families']);
		const result = (await loadContent(content)).content;
		assert.equal(result.filters.audiences[0].value, 'families');
		assert.ok(result.programs.every(({ audience }) => audience.includes('families') && !audience.includes('all-ages')));
	});
});

test('renames every supported collection and updates all of its references', async () => {
	await setup(async (directory) => {
		const before = await loadContent(directory);
		for (const [name, collection] of Object.entries(collections)) {
			const items = collection.path.reduce((node, key) => node[key], before.content[collection.section]);
			assert.ok(items.length, `${name} has content to rename`);
			const from = items[0][collection.idKey];
			const plan = await planCollectionIdChange(name, 'rename', [from, `renamed-${name}`], directory);
			assert.equal(plan.affected.length > 0, collection.references.length > 0 && name !== 'notices', name);
			await applyCollectionIdChange(plan, plan.token);
			const after = (await loadContent(directory)).content;
			const renamed = collection.path.reduce((node, key) => node[key], after[collection.section]);
			assert.equal(renamed[0][collection.idKey], `renamed-${name}`);
			assert.ok(
				!JSON.stringify(after).includes(`"${from}"`) || name === 'programs',
				`${name} left no stale references`,
			);
			const restore = await planCollectionIdChange(name, 'rename', [`renamed-${name}`, from], directory);
			await applyCollectionIdChange(restore, restore.token);
		}
		assert.deepEqual((await loadContent(directory)).content, before.content);
	});
});

test('rejects unknown collections, prototype names and additions that need more than labels', async () => {
	await setup(async (directory) => {
		await assert.rejects(planCollectionIdChange('missing', 'rename', ['a', 'b'], directory), /Unknown collection/);
		await assert.rejects(planCollectionIdChange('constructor', 'rename', ['a', 'b'], directory), /Unknown collection/);
		await assert.rejects(
			planCollectionIdChange('locations', 'add', ['new', 'New', 'Nouveau'], directory),
			/more than labels/,
		);
		const categories = await planCollectionIdChange('categories', 'add', ['arts', 'Arts', 'Arts'], directory);
		await applyCollectionIdChange(categories, categories.token);
		assert.ok((await loadContent(directory)).content.categories.some(({ id }) => id === 'arts'));
	});
});

test('registry paths resolve against the actual content', async () => {
	const { content } = await loadContent();
	for (const [name, { section, path, references }] of Object.entries(collections)) {
		assert.ok(Array.isArray(path.reduce((node, key) => node[key], content[section])), name);
		for (const reference of references)
			assert.ok(reference.section in content, `${name} reference ${reference.section}`);
	}
});
