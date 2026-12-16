import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const contentDirectory = fileURLToPath(new URL('../../content/', import.meta.url));

export const contentSections = {
	'assets.json': 'assets',
	'page-copy.json': 'pageCopy',
	'temporary-api-diagnostics.json': 'apiDiagnostics',
	'home.json': 'home',
	'filters.json': 'filters',
	'categories.json': 'categories',
	'locations.json': 'locations',
	'programs.json': 'programs',
	'notices.json': 'notices',
	'donation-options.json': 'donationOptions',
};

async function assertNoMigration(directory) {
	for (const file of ['.collection-ids-migration.lock', '.collection-ids-migration.json']) {
		try {
			await lstat(join(directory, file));
		} catch (error) {
			if (error.code === 'ENOENT') continue;
			throw error;
		}
		throw new Error(
			'A collection ID change is in progress or needs recovery. Stop editors and run pnpm content:edit-collection-ids --recover.',
		);
	}
}

export async function loadContent(directory = contentDirectory, { allowMigration = false } = {}) {
	if (!allowMigration) await assertNoMigration(directory);
	const snapshots = new Map();
	const sections = {};
	for (const [file, key] of Object.entries(contentSections)) {
		const path = join(directory, file);
		let text;
		let value;
		try {
			text = await readFile(path, 'utf8');
			value = JSON.parse(text);
		} catch (error) {
			throw new Error(`Cannot read ${path}: ${error.message}`, { cause: error });
		}
		if (
			!value ||
			Array.isArray(value) ||
			typeof value !== 'object' ||
			Object.keys(value).length !== 1 ||
			!Object.hasOwn(value, key)
		) {
			throw new Error(`${path} must contain exactly the ${key} field.`);
		}
		snapshots.set(path, text);
		sections[key] = value[key];
	}
	if (!sections.pageCopy || Array.isArray(sections.pageCopy) || typeof sections.pageCopy !== 'object') {
		throw new Error(`${join(directory, 'page-copy.json')}: pageCopy must be an object.`);
	}
	if (Object.hasOwn(sections.pageCopy, 'apiDiagnostics')) {
		throw new Error(`${join(directory, 'page-copy.json')}: apiDiagnostics belongs in temporary-api-diagnostics.json.`);
	}
	const { apiDiagnostics, ...content } = sections;
	content.pageCopy = { ...content.pageCopy, apiDiagnostics };
	if (!allowMigration) await assertNoMigration(directory);
	return { content, snapshots };
}

export async function assertContentUnchanged(snapshots) {
	for (const [path, original] of snapshots) {
		if ((await readFile(path, 'utf8')) !== original) {
			throw new Error(`${path} changed during synchronisation; no changes were written`);
		}
	}
}
