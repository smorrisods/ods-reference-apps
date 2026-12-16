import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, copyFile, lstat, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { parse, stringify } from 'yaml';
import { buildAppAssets, sanitizeSvg, validateAssetFiles } from './asset-pipeline.mjs';
import { createEditorServer } from './serve-editor.mjs';
import { validateEditorConfig } from './editor-config.mjs';
import { assertContentUnchanged, contentSections, loadContent } from './load-content.mjs';
import { validateContent } from './validate.mjs';
import { createContentModule } from '../../services/mock-api/scripts/content-module.mjs';
import { createAssetsModule, createPageCopyDictionaries } from './page-copy-module.mjs';
import { assetSyncDiagnostics, planAssetSync, syncAssets } from './sync-assets.mjs';

const { content: sample } = await loadContent();
const garden = sample.assets.find(({ id }) => id === 'community-garden-illustration');
if (!garden) throw new Error('The community garden test asset is missing.');
const assetSample = { ...sample, assets: [garden] };
const execFileAsync = promisify(execFile);

async function writeContentFiles(directory, content) {
	const pageCopy = { ...content.pageCopy };
	const apiDiagnostics = pageCopy.apiDiagnostics;
	delete pageCopy.apiDiagnostics;
	for (const [file, key] of Object.entries(contentSections)) {
		const value = key === 'pageCopy' ? pageCopy : key === 'apiDiagnostics' ? apiDiagnostics : content[key];
		await writeFile(join(directory, file), JSON.stringify({ [key]: value }));
	}
}

test('assembles distinct editor files without losing content and rejects misplaced or missing fields', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-content-sections-'));
	try {
		await writeContentFiles(directory, sample);
		assert.deepEqual((await loadContent(directory)).content, sample);
		const pageCopy = structuredClone(sample.pageCopy);
		await writeFile(join(directory, 'page-copy.json'), JSON.stringify({ pageCopy }));
		await assert.rejects(loadContent(directory), /apiDiagnostics belongs in temporary-api-diagnostics/);
		await writeContentFiles(directory, sample);
		await writeFile(join(directory, 'programs.json'), JSON.stringify({ programs: sample.programs, assets: [] }));
		await assert.rejects(loadContent(directory), /must contain exactly the programs field/);
		await rm(join(directory, 'programs.json'));
		await assert.rejects(loadContent(directory), /Cannot read .*programs\.json/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('detects changes to any source section before asset sync writes', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-content-snapshot-'));
	try {
		await writeContentFiles(directory, sample);
		const { snapshots } = await loadContent(directory);
		await assertContentUnchanged(snapshots);
		await writeFile(join(directory, 'programs.json'), '{}');
		await assert.rejects(assertContentUnchanged(snapshots), /programs\.json changed during synchronisation/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('preserves independent sequential and concurrent section edits', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-content-edits-'));
	try {
		await writeContentFiles(directory, sample);
		const pageCopy = structuredClone(sample.pageCopy);
		const diagnostics = pageCopy.apiDiagnostics;
		delete pageCopy.apiDiagnostics;
		pageCopy.programTitle.en = 'Updated programs';
		await writeFile(join(directory, 'page-copy.json'), JSON.stringify({ pageCopy }));
		diagnostics.en = 'Updated diagnostics';
		await writeFile(join(directory, 'temporary-api-diagnostics.json'), JSON.stringify({ apiDiagnostics: diagnostics }));
		let { content } = await loadContent(directory);
		assert.equal(content.pageCopy.programTitle.en, 'Updated programs');
		assert.equal(content.pageCopy.apiDiagnostics.en, 'Updated diagnostics');

		pageCopy.programTitle.en = 'Concurrent programs';
		diagnostics.en = 'Concurrent diagnostics';
		await Promise.all([
			writeFile(join(directory, 'page-copy.json'), JSON.stringify({ pageCopy })),
			writeFile(join(directory, 'temporary-api-diagnostics.json'), JSON.stringify({ apiDiagnostics: diagnostics })),
		]);
		({ content } = await loadContent(directory));
		assert.equal(content.pageCopy.programTitle.en, 'Concurrent programs');
		assert.equal(content.pageCopy.apiDiagnostics.en, 'Concurrent diagnostics');
		assert.deepEqual(content.assets, sample.assets);
		assert.deepEqual(content.programs, sample.programs);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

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

test('validates single-day and weekly schedules in the selected timezone', () => {
	const content = structuredClone(sample);
	content.programs[0].schedules = [
		{
			type: 'single-day',
			date: '2027-01-15',
			startTime: '09:00',
			timeZone: 'America/Toronto',
			description: { en: 'One day', fr: 'Une journée' },
		},
		{
			type: 'weekly',
			days: ['monday', 'wednesday'],
			startDate: '2027-01-11',
			endDate: '2027-03-31',
			startTime: '09:00',
			endTime: '10:00',
			timeZone: 'America/Toronto',
			description: { en: 'Weekly', fr: 'Chaque semaine' },
		},
	];
	assert.deepEqual(validateContent(content), []);

	const invalidSingleDate = structuredClone(content);
	invalidSingleDate.programs[0].schedules[0].date = '2027-02-29';
	expectError(invalidSingleDate, '/programs/0/schedules/0/date: invalid calendar date');

	const reversedWeeklyRange = structuredClone(content);
	reversedWeeklyRange.programs[0].schedules[1].endDate = '2027-01-10';
	expectError(reversedWeeklyRange, '/programs/0/schedules/1/endDate: must not be before startDate');

	const missingDateFacet = structuredClone(content);
	missingDateFacet.filters.days = missingDateFacet.filters.days.filter(({ value }) => value !== 'friday');
	expectError(missingDateFacet, '/programs/0/schedules/0/date: weekday friday is not configured');

	const missingStartTime = structuredClone(content);
	delete missingStartTime.programs[0].schedules[0].startTime;
	expectError(missingStartTime, "must have required property 'startTime'");

	const wrongTimeZone = structuredClone(content);
	wrongTimeZone.programs[0].schedules[0].timeZone = 'UTC';
	expectError(wrongTimeZone, 'must be equal to constant');
});

test('requires unique asset IDs and paths and rejects obsolete program image associations', () => {
	const content = structuredClone(assetSample);
	assert.deepEqual(validateContent(content), []);
	const obsolete = structuredClone(content);
	obsolete.programs[0].imageAssetIds = [garden.id];
	expectError(obsolete, '/programs/0: must NOT have additional properties');
	content.assets.push(structuredClone(content.assets[0]));
	content.assets[1].id = content.assets[0].id;
	expectError(content, '/assets/1/id');
	expectError(content, '/assets/1/src');

	content.assets[1].id = 'another-asset';
	content.assets[1].src = '/media/another.svg';
	delete content.assets[0].source;
	content.assets[0].rights = '';
	assert.ok(
		!validateContent(content).some((error) => error.includes('/assets/0/source') || error.includes('/assets/0/rights')),
	);
	content.assets[0].alt.fr = '';
	expectError(content, '/assets/0/alt/fr');
});

test('synchronises uploaded assets and metadata without changing programs', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-asset-sync-'));
	const assetsDirectory = join(directory, 'assets');
	const metadataDirectory = join(directory, 'metadata');
	const contentPath = join(directory, 'assets.json');
	await mkdir(assetsDirectory);
	await mkdir(metadataDirectory);
	const image = await readFile(new URL('../../content/assets/community-garden.svg', import.meta.url));
	const metadata = JSON.parse(
		await readFile(new URL('../../.sveltia/media/content/assets/community-garden.svg.json', import.meta.url), 'utf8'),
	);
	await writeFile(join(assetsDirectory, 'community-garden.svg'), image);
	await writeFile(join(metadataDirectory, 'community-garden.svg.json'), JSON.stringify(metadata));
	await writeContentFiles(directory, assetSample);
	await chmod(contentPath, 0o600);

	try {
		const options = { assetsDirectory, metadataDirectory, contentPath };
		assert.equal(await syncAssets(options), false);
		assert.deepEqual(assetSyncDiagnostics(await planAssetSync(assetSample, options)), []);
		await writeFile(join(assetsDirectory, 'new.svg'), image);
		const before = await readFile(contentPath, 'utf8');
		const missingMetadata = assetSyncDiagnostics(await planAssetSync(assetSample, options)).join('\n');
		assert.match(missingMetadata, /new\.svg: cannot read Sveltia metadata/);
		assert.match(missingMetadata, /Resolve the asset errors above, then run pnpm content:sync-assets/);
		await assert.rejects(syncAssets(options), /new.svg: cannot read Sveltia metadata/);
		assert.equal(await readFile(contentPath, 'utf8'), before);

		const newMetadata = structuredClone(metadata);
		newMetadata.fields.assetId = 'new-image';
		newMetadata.fields.altEn = 'New image';
		newMetadata.fields.altFr = 'Nouvelle image';
		delete newMetadata.fields.source;
		delete newMetadata.fields.rights;
		await writeFile(join(metadataDirectory, 'new.svg.json'), JSON.stringify(newMetadata));
		metadata.fields.altEn = 'Updated illustration';
		await writeFile(join(metadataDirectory, 'community-garden.svg.json'), JSON.stringify(metadata));
		assert.equal(await syncAssets(options), true);
		assert.equal((await lstat(contentPath)).mode & 0o777, 0o600);
		const { content: result } = await loadContent(directory);
		assert.equal(result.assets[0].alt.en, 'Updated illustration');
		assert.equal(Object.hasOwn(result.assets[0], 'programIds'), false);
		assert.equal(Object.hasOwn(result.assets[1], 'programIds'), false);
		assert.equal(result.assets[1].src, '/media/new.svg');
		assert.equal(result.assets[1].source, '');
		assert.equal(result.assets[1].rights, '');
		assert.equal(result.assets[0].rights, assetSample.assets[0].rights);
		assert.deepEqual(result.programs, assetSample.programs);
		assert.match(createAssetsModule(result), /Updated illustration/);
		assert.deepEqual(
			(await buildAppAssets(result, 'react', { assetsDirectory, outputDirectory: join(directory, 'output') })).files,
			['community-garden.svg', 'new.svg'],
		);
		assert.equal(await syncAssets(options), false);
		newMetadata.fields.source = 'Updated source';
		newMetadata.fields.rights = 'Licence details';
		await writeFile(join(metadataDirectory, 'new.svg.json'), JSON.stringify(newMetadata));
		assert.match(
			assetSyncDiagnostics(await planAssetSync(result, options)).join('\n'),
			/Shared asset metadata differs.*run pnpm content:sync-assets/,
		);
		assert.equal(await syncAssets(options), true);
		const { content: updated } = await loadContent(directory);
		assert.equal(updated.assets[1].source, 'Updated source');
		assert.equal(updated.assets[1].rights, 'Licence details');

		await writeFile(join(assetsDirectory, 'new.svg'), 'not an SVG');
		const validRegistry = await readFile(contentPath, 'utf8');
		await assert.rejects(syncAssets(options), /invalid|SVG/i);
		assert.equal(await readFile(contentPath, 'utf8'), validRegistry);
		await writeFile(join(assetsDirectory, 'new.svg'), image);

		newMetadata.fields.rights = 42;
		await writeFile(join(metadataDirectory, 'new.svg.json'), JSON.stringify(newMetadata));
		await assert.rejects(syncAssets(options), /optional metadata fields must be strings: rights/);
		delete newMetadata.fields.rights;
		newMetadata.fields.assetId = metadata.fields.assetId;
		await writeFile(join(metadataDirectory, 'new.svg.json'), JSON.stringify(newMetadata));
		await assert.rejects(syncAssets(options), /duplicate asset ID/);
		newMetadata.fields.assetId = 'new-image';
		newMetadata.fields.altFr = '';
		await writeFile(join(metadataDirectory, 'new.svg.json'), JSON.stringify(newMetadata));
		await assert.rejects(syncAssets(options), /missing metadata fields: altFr/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('reports renamed and removed assets without changing the registry', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-asset-rename-'));
	const assetsDirectory = join(directory, 'assets');
	const metadataDirectory = join(directory, 'metadata');
	const contentPath = join(directory, 'assets.json');
	await mkdir(assetsDirectory);
	await mkdir(metadataDirectory);
	const image = await readFile(new URL('../../content/assets/community-garden.svg', import.meta.url));
	const metadata = await readFile(
		new URL('../../.sveltia/media/content/assets/community-garden.svg.json', import.meta.url),
	);
	const options = { assetsDirectory, metadataDirectory, contentPath };
	try {
		await writeFile(join(assetsDirectory, 'renamed.svg'), image);
		await writeFile(join(metadataDirectory, 'renamed.svg.json'), metadata);
		assert.match((await planAssetSync(assetSample, options)).errors.join('\n'), /path changed.*review/);
		await rm(join(assetsDirectory, 'renamed.svg'));
		await writeContentFiles(directory, assetSample);
		const before = await readFile(contentPath, 'utf8');
		const plan = await planAssetSync(assetSample, { ...options, previewRemovals: true });
		assert.deepEqual(plan.errors, []);
		assert.deepEqual(
			plan.removed.map(({ id }) => id),
			[garden.id],
		);
		await assert.rejects(syncAssets(options), /preview removal/);
		await assert.rejects(syncAssets({ ...options, previewRemovals: true }), /preview removal/);
		await assert.rejects(syncAssets({ ...options, removeIds: ['wrong-id'] }), /no missing registered asset matches/);
		assert.equal(await readFile(contentPath, 'utf8'), before);
		assert.equal(await syncAssets({ ...options, removeIds: [garden.id] }), true);
		assert.deepEqual(JSON.parse(await readFile(contentPath, 'utf8')).assets, []);
		await rm(assetsDirectory, { recursive: true });
		await rm(metadataDirectory, { recursive: true });
		const { content: empty } = await loadContent(directory);
		assert.deepEqual(assetSyncDiagnostics(await planAssetSync(empty, options)), []);
		assert.deepEqual((await validateAssetFiles(empty, options)).errors, []);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('previews and explicitly removes only named missing assets through the CLI', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-asset-cli-'));
	const toolingDirectory = join(directory, 'tooling/content');
	const contentPath = join(directory, 'content/assets.json');
	await mkdir(toolingDirectory, { recursive: true });
	await mkdir(join(directory, 'content'));
	await symlink(new URL('../../node_modules', import.meta.url), join(directory, 'node_modules'), 'dir');
	for (const file of [
		'sync-assets.mjs',
		'asset-pipeline.mjs',
		'validate.mjs',
		'load-content.mjs',
		'contract-choices.mjs',
		'schema.json',
	]) {
		await copyFile(new URL(`./${file}`, import.meta.url), join(toolingDirectory, file));
	}
	await mkdir(join(directory, 'services/api'), { recursive: true });
	await copyFile(
		new URL('../../services/api/openapi.yaml', import.meta.url),
		join(directory, 'services/api/openapi.yaml'),
	);
	const content = structuredClone(assetSample);
	await writeContentFiles(join(directory, 'content'), content);
	const original = await readFile(contentPath, 'utf8');
	const script = await realpath(join(toolingDirectory, 'sync-assets.mjs'));
	try {
		const preview = await execFileAsync(process.execPath, [script, '--preview-removals']);
		assert.match(preview.stdout, /community-garden-illustration: \/media\/community-garden\.svg/);
		assert.equal(await readFile(contentPath, 'utf8'), original);
		await assert.rejects(execFileAsync(process.execPath, [script, '--remove-missing', 'wrong-id']), /wrong-id/);
		assert.equal(await readFile(contentPath, 'utf8'), original);
		await execFileAsync(process.execPath, [script, '--remove-missing', garden.id]);
		assert.deepEqual(JSON.parse(await readFile(contentPath, 'utf8')).assets, []);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});

test('sanitizes active SVG markup and rejects external paint references', () => {
	const unsafe = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 10 10"><script>alert(1)</script><foreignObject><p>unsafe</p></foreignObject><rect width="10" height="10" fill="#ffffff"/></svg>`;
	const sanitized = sanitizeSvg(unsafe);
	assert.equal(sanitized.changed, true);
	assert.doesNotMatch(sanitized.content, /script|foreignObject|onload/i);
	assert.match(sanitized.content, /<rect\b/);

	assert.throws(
		() =>
			sanitizeSvg(
				'<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.test/paint.svg#paint)"/></svg>',
			),
		/unsupported paint value/,
	);
});

test('checks asset files and copies sanitized assets for every app target', async () => {
	const temporaryDirectory = await mkdtemp(join(tmpdir(), 'ods-content-assets-'));
	const assetsDirectory = join(temporaryDirectory, 'source');
	await mkdir(assetsDirectory);
	const svg = await readFile(new URL('../../content/assets/community-garden.svg', import.meta.url));
	await writeFile(join(assetsDirectory, 'community-garden.svg'), svg);

	try {
		assert.deepEqual((await validateAssetFiles(assetSample, { assetsDirectory })).errors, []);
		for (const appName of ['react', 'nextjs', 'angular']) {
			const outputDirectory = join(temporaryDirectory, appName, 'public', 'media');
			const result = await buildAppAssets(assetSample, appName, { assetsDirectory, outputDirectory });
			assert.deepEqual(result.files, ['community-garden.svg']);
			assert.deepEqual(result.warnings, []);
			assert.deepEqual(
				await readFile(join(outputDirectory, 'community-garden.svg'), 'utf8'),
				sanitizeSvg(svg.toString()).content,
			);
		}

		const unsafeSvg = '<svg xmlns="http://www.w3.org/2000/svg"><script>unsafe</script><rect width="1"/></svg>';
		await writeFile(join(assetsDirectory, 'community-garden.svg'), unsafeSvg);
		const sanitizedBuild = await buildAppAssets(assetSample, 'react', {
			assetsDirectory,
			outputDirectory: join(temporaryDirectory, 'react', 'public', 'media'),
		});
		assert.equal(sanitizedBuild.warnings.length, 1);
		assert.match(sanitizedBuild.warnings[0], /SVG markup was removed/);
		assert.doesNotMatch(
			await readFile(join(temporaryDirectory, 'react', 'public', 'media', 'community-garden.svg'), 'utf8'),
			/<script\b/i,
		);

		await writeFile(join(assetsDirectory, 'community-garden.svg'), svg);
		await writeFile(join(assetsDirectory, 'unregistered.png'), Buffer.from([1, 2, 3]));
		assert.ok(
			(await validateAssetFiles(assetSample, { assetsDirectory })).errors.some((error) =>
				error.includes('not registered'),
			),
		);
		const unsafePathContent = structuredClone(assetSample);
		unsafePathContent.assets[0].src = '/media/%2e%2e/package.json';
		assert.ok(
			(await validateAssetFiles(unsafePathContent, { assetsDirectory })).errors.some((error) =>
				error.includes('unsafe path segment'),
			),
		);
	} finally {
		await rm(temporaryDirectory, { recursive: true, force: true });
	}
});

test('rejects oversized, missing and incorrectly typed assets', async () => {
	const temporaryDirectory = await mkdtemp(join(tmpdir(), 'ods-content-invalid-assets-'));
	const content = structuredClone(assetSample);
	content.assets[0].src = '/media/too-large.png';
	await writeFile(join(temporaryDirectory, 'too-large.png'), Buffer.alloc(1024 * 1024 + 1));

	try {
		assert.ok((await validateAssetFiles(content, { assetsDirectory: temporaryDirectory })).errors[0].includes('1 MB'));
		content.assets[0].src = '/media/missing.webp';
		assert.ok(
			(await validateAssetFiles(content, { assetsDirectory: temporaryDirectory })).errors[0].includes('does not exist'),
		);
		await writeFile(join(temporaryDirectory, 'wrong.png'), Buffer.from('not a PNG'));
		content.assets[0].src = '/media/wrong.png';
		assert.ok(
			(await validateAssetFiles(content, { assetsDirectory: temporaryDirectory })).errors[0].includes('do not match'),
		);
	} finally {
		await rm(temporaryDirectory, { recursive: true, force: true });
	}
});

test('validates the local Sveltia config and serves only its admin files', async () => {
	assert.deepEqual(await validateEditorConfig(), []);
	const server = createEditorServer();
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	const address = server.address();
	if (!address || typeof address === 'string') throw new Error('Editor server did not bind to a TCP port.');
	const baseUrl = `http://127.0.0.1:${address.port}`;

	try {
		const admin = await fetch(`${baseUrl}/admin/index.html`);
		assert.equal(admin.status, 200);
		assert.match(await admin.text(), /@sveltia\/cms/);
		const config = await fetch(`${baseUrl}/admin/config.yml`);
		assert.equal(config.status, 200);
		const configText = await config.text();
		assert.match(configText, /media_folder: \/content\/assets/);
		const editorConfig = parse(configText);
		const files = editorConfig.collections[0].files;
		assert.equal(
			files.some(({ file }) => file === 'content/assets.json'),
			false,
		);
		assert.match(files.find(({ file }) => file === 'content/temporary-api-diagnostics.json').label, /temporary/i);
		assert.equal((await fetch(`${baseUrl}/package.json`)).status, 404);
		assert.equal((await fetch(`${baseUrl}/admin/%2e%2e%2f..%2fpackage.json`)).status, 404);
	} finally {
		await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
	}
});

test('rejects editor views sharing a file or exposing diagnostics in page copy', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-editor-config-'));
	const path = join(directory, 'config.yml');
	try {
		const config = parse(await readFile(new URL('../../content/admin/config.yml', import.meta.url), 'utf8'));
		const files = config.collections[0].files;
		const pageCopy = files.find(({ file }) => file === 'content/page-copy.json');
		const diagnostics = files.find(({ file }) => file === 'content/temporary-api-diagnostics.json');
		pageCopy.fields[0].fields.push(diagnostics.fields[0]);
		diagnostics.file = pageCopy.file;
		await writeFile(path, stringify(config));
		const errors = (await validateEditorConfig(path)).join('\n');
		assert.match(errors, /page-copy\.json must have exactly one JSON editor view/);
		assert.match(errors, /temporary-api-diagnostics\.json must have exactly one JSON editor view/);
		assert.match(errors, /API diagnostics must not appear in the page-copy view/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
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

test('asset module includes all registered images by ID and bilingual alt text without page copy', () => {
	const content = structuredClone(sample);
	content.assets.push({ id: 'another-image', src: '/media/another.svg', alt: { en: 'Another', fr: 'Autre' } });
	const module = createAssetsModule(content);
	const json = module.slice(module.indexOf('Object.fromEntries(') + 'Object.fromEntries('.length, module.indexOf(');'));
	const actual = Object.fromEntries(JSON.parse(json));
	assert.deepEqual(actual[garden.id], { src: garden.src, alt: garden.alt });
	assert.deepEqual(actual['another-image'], { src: '/media/another.svg', alt: { en: 'Another', fr: 'Autre' } });
	assert.doesNotMatch(module, /pageCopy|export default/);

	content.pageCopy.programTitle.fr = '';
	assert.throws(() => createAssetsModule(content), /Refusing to build app with invalid shared content/);
});

test('generates identical semantic keys and preserves every page-copy value for both locales', () => {
	const content = structuredClone(sample);
	content.pageCopy.apiDiagnostics.fr = 'Diagnostics « temporaires »\nà vérifier';
	const dictionaries = createPageCopyDictionaries(content);
	for (const locale of ['en', 'fr']) {
		const copy = content.pageCopy;
		assert.deepEqual(dictionaries[locale], {
			common: { applicationViews: copy.applicationViews[locale], language: copy.languageLabel[locale] },
			programs: {
				title: copy.programTitle[locale],
				refresh: copy.refreshPrograms[locale],
				loading: copy.loadingPrograms[locale],
				loadError: copy.loadError[locale],
				empty: copy.emptyPrograms[locale],
				search: copy.searchPrograms[locale],
				day: copy.filterDay[locale],
				allDays: copy.allDays[locale],
				cost: copy.filterCost[locale],
				allCosts: copy.allCosts[locale],
				sort: copy.sortPrograms[locale],
				sortRecommended: copy.sortRecommended[locale],
				sortPopular: copy.sortPopular[locale],
				applyFilters: copy.applyFilters[locale],
				clearFilters: copy.clearFilters[locale],
				noMatches: copy.noMatchingPrograms[locale],
				available: copy.availablePrograms[locale],
				scheduleTimeZone: copy.scheduleTimeZone[locale],
			},
			navigation: { apiDiagnostics: copy.apiDiagnostics[locale] },
		});
	}
	assert.deepEqual(
		Object.fromEntries(Object.entries(dictionaries.en).map(([group, values]) => [group, Object.keys(values)])),
		Object.fromEntries(Object.entries(dictionaries.fr).map(([group, values]) => [group, Object.keys(values)])),
	);
	assert.deepEqual(JSON.parse(JSON.stringify(dictionaries.fr)), dictionaries.fr);
	assert.ok(!JSON.stringify(dictionaries).includes('/media/'));
});

test('rejects invalid, missing or unmapped page copy instead of emitting incomplete dictionaries', () => {
	const invalid = structuredClone(sample);
	invalid.pageCopy.programTitle.fr = '';
	assert.throws(() => createPageCopyDictionaries(invalid), /invalid shared content/);
	const missing = structuredClone(sample);
	delete missing.pageCopy.apiDiagnostics;
	assert.throws(() => createPageCopyDictionaries(missing), /Missing: apiDiagnostics/);
	const unmapped = structuredClone(sample);
	unmapped.pageCopy.newText = { en: 'New text', fr: 'Nouveau texte' };
	assert.throws(() => createPageCopyDictionaries(unmapped), /Unmapped: newText/);
});

test('each app content build writes local dictionaries and its asset registry module', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-page-copy-cli-'));
	try {
		const toolingDirectory = join(directory, 'tooling/content');
		await mkdir(toolingDirectory, { recursive: true });
		await mkdir(join(directory, 'content/assets'), { recursive: true });
		await mkdir(join(directory, 'services/api'), { recursive: true });
		await symlink(new URL('../../node_modules', import.meta.url), join(directory, 'node_modules'), 'dir');
		for (const file of [
			'build-app-copy.mjs',
			'page-copy-module.mjs',
			'asset-pipeline.mjs',
			'sync-assets.mjs',
			'validate.mjs',
			'load-content.mjs',
			'contract-choices.mjs',
			'schema.json',
		]) {
			await copyFile(new URL(`./${file}`, import.meta.url), join(toolingDirectory, file));
		}
		await copyFile(
			new URL('../../services/api/openapi.yaml', import.meta.url),
			join(directory, 'services/api/openapi.yaml'),
		);
		const content = structuredClone(sample);
		content.assets = [];
		await writeContentFiles(join(directory, 'content'), content);
		const script = await realpath(join(toolingDirectory, 'build-app-copy.mjs'));
		const expected = createPageCopyDictionaries(content);
		for (const app of ['react', 'nextjs', 'angular']) {
			await execFileAsync(process.execPath, [script, app]);
			const generated = join(directory, 'apps', app, 'src/generated');
			assert.equal(await readFile(join(generated, 'assets.ts'), 'utf8'), createAssetsModule(content));
			await assert.rejects(readFile(join(generated, 'page-copy.ts')), { code: 'ENOENT' });
			await assert.rejects(readFile(join(generated, 'program-assets.ts')), { code: 'ENOENT' });
			for (const locale of ['en', 'fr']) {
				assert.deepEqual(
					JSON.parse(await readFile(join(generated, 'i18n', `${locale}.json`), 'utf8')),
					expected[locale],
				);
			}
		}
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
