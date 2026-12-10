import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format } from 'prettier';
import { assertContentUnchanged, contentDirectory, contentSections, loadContent } from './load-content.mjs';
import { validateContent } from './validate.mjs';

const lockName = '.collection-ids-migration.lock';
const journalName = '.collection-ids-migration.json';
const permissionMask = 0o777;
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Add an entry here to support another collection. `section` is a key of `contentSections`, `path` locates the
// collection array inside it, and each reference path uses `*` for every array element. `labelKey` enables `add`.
export const collections = {
	audiences: {
		section: 'filters',
		path: ['audiences'],
		idKey: 'value',
		labelKey: 'label',
		references: [{ section: 'programs', path: ['*', 'audience', '*'] }],
	},
	categories: {
		section: 'categories',
		path: [],
		idKey: 'id',
		labelKey: 'name',
		references: [
			{ section: 'programs', path: ['*', 'categoryId'] },
			{ section: 'home', path: ['categoryIds', '*'] },
		],
	},
	locations: {
		section: 'locations',
		path: [],
		idKey: 'id',
		references: [{ section: 'programs', path: ['*', 'locationId'] }],
	},
	programs: {
		section: 'programs',
		path: [],
		idKey: 'id',
		references: [{ section: 'home', path: ['featuredProgramId'] }],
	},
	notices: { section: 'notices', path: [], idKey: 'id', references: [] },
};

const sectionFiles = Object.fromEntries(Object.entries(contentSections).map(([file, section]) => [section, file]));
const allowedFiles = new Set(
	Object.values(collections).flatMap(({ section, references }) =>
		[section, ...references.map((reference) => reference.section)].map((name) => sectionFiles[name]),
	),
);

function locate(node, segments, pointer, found) {
	const [head, ...rest] = segments;
	if (node === null || typeof node !== 'object') return;
	const keys = head === '*' ? (Array.isArray(node) ? node.keys() : []) : Object.hasOwn(node, head) ? [head] : [];
	for (const key of keys) {
		if (rest.length) locate(node[key], rest, `${pointer}/${key}`, found);
		else found.push({ container: node, key, pointer: `${pointer}/${key}` });
	}
}

export async function planCollectionIdChange(collectionName, operation, args, directory = contentDirectory) {
	const collection = Object.hasOwn(collections, collectionName) ? collections[collectionName] : undefined;
	if (!collection)
		throw new Error(`Unknown collection ${collectionName}. Use one of: ${Object.keys(collections).join(', ')}.`);
	const { content, snapshots } = await loadContent(directory);
	const errors = validateContent(content);
	if (errors.length) throw new Error(`Fix content before changing ${collectionName}:\n${errors.join('\n')}`);
	const [from, to, french] = args;
	const newId = operation === 'rename' ? to : from;
	if (typeof newId !== 'string' || !idPattern.test(newId)) {
		throw new Error('New IDs must use lowercase letters, digits and single hyphens.');
	}
	const items = collection.path.reduce((node, key) => node[key], content[collection.section]);
	const find = (id) => items.find((item) => item[collection.idKey] === id);
	const affected = [];
	if (operation === 'rename' && args.length === 2) {
		if (!find(from)) throw new Error(`Unknown ${collectionName} ID: ${from}`);
		if (find(to)) throw new Error(`${collectionName} ID already exists: ${to}`);
		find(from)[collection.idKey] = to;
		for (const { section, path } of collection.references) {
			const found = [];
			locate(content[section], path, `/${section}`, found);
			for (const { container, key, pointer } of found) {
				if (container[key] !== from) continue;
				container[key] = to;
				affected.push(pointer);
			}
		}
	} else if (operation === 'add' && args.length === 3 && collection.labelKey) {
		if (find(from)) throw new Error(`${collectionName} ID already exists: ${from}`);
		items.push({ [collection.idKey]: from, [collection.labelKey]: { en: to, fr: french } });
	} else if (operation === 'add' && !collection.labelKey) {
		throw new Error(`Adding ${collectionName} needs more than labels; edit the content in the editor, then validate.`);
	} else {
		throw new Error(
			'Use rename <collection> <old-id> <new-id> or add <collection> <id> <English-label> <French-label>.',
		);
	}
	const validation = validateContent(content);
	if (validation.length) throw new Error(`Invalid ${collectionName} change:\n${validation.join('\n')}`);
	const changes = [];
	for (const [file, key] of Object.entries(contentSections)) {
		if (!allowedFiles.has(file)) continue;
		const original = snapshots.get(join(directory, file));
		if (JSON.stringify(JSON.parse(original)[key]) === JSON.stringify(content[key])) continue;
		const output = await format(JSON.stringify({ [key]: content[key] }), {
			parser: 'json',
			useTabs: true,
			tabWidth: 2,
			printWidth: 120,
		});
		changes.push({ file, original, output });
	}
	const token = createHash('sha256')
		.update(JSON.stringify({ collectionName, operation, args, snapshots: [...snapshots], changes }))
		.digest('hex');
	return { directory, snapshots, changes, token, affected };
}

async function replace(path, text, mode, io) {
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		await io.writeFile(temporary, text, { flag: 'wx', mode });
		await io.chmod(temporary, mode);
		await io.rename(temporary, path);
	} finally {
		await io.rm(temporary, { force: true });
	}
}

async function restore(directory, changes, io) {
	for (const { file, original, output } of changes) {
		const current = await io.readFile(join(directory, file), 'utf8');
		if (current !== original && current !== output) {
			throw new Error(`${file} has external changes. Recovery files retained; do not overwrite those changes.`);
		}
	}
	for (const { file, original, output, mode } of changes) {
		const path = join(directory, file);
		const info = await io.lstat(path);
		if (!info.isFile() || info.isSymbolicLink()) throw new Error(`${file} must be a regular file.`);
		const current = await io.readFile(path, 'utf8');
		if (current === output) await replace(path, original, mode, io);
		else if (current !== original) throw new Error(`${file} changed during recovery. Recovery files retained.`);
	}
}

export async function applyCollectionIdChange(plan, token, io = fs) {
	if (token !== plan.token) throw new Error('Preview token does not match current content. Run a fresh preview.');
	const lock = join(plan.directory, lockName);
	const journal = join(plan.directory, journalName);
	await io.writeFile(lock, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 });
	let journalCreated = false;
	let completed = false;
	let changes;
	try {
		await assertContentUnchanged(plan.snapshots);
		changes = await Promise.all(
			plan.changes.map(async (change) => {
				const info = await io.lstat(join(plan.directory, change.file));
				if (!info.isFile() || info.isSymbolicLink()) throw new Error(`${change.file} must be a regular file.`);
				return { ...change, mode: info.mode & permissionMask };
			}),
		);
		await io.writeFile(journal, JSON.stringify({ changes }), { flag: 'wx', mode: 0o600 });
		journalCreated = true;
		for (const change of changes) {
			await assertContentUnchanged(plan.snapshots);
			const path = join(plan.directory, change.file);
			await replace(path, change.output, change.mode, io);
			plan.snapshots.set(path, change.output);
		}
		await assertContentUnchanged(plan.snapshots);
		const { content } = await loadContent(plan.directory, { allowMigration: true });
		const errors = validateContent(content);
		if (errors.length) throw new Error(errors.join('\n'));
		await assertContentUnchanged(plan.snapshots);
		completed = true;
	} catch (error) {
		if (journalCreated) {
			try {
				await restore(plan.directory, changes, io);
				completed = true;
			} catch (recoveryError) {
				throw new AggregateError(
					[error, recoveryError],
					`Collection ID change failed; recovery required. Stop editors and run pnpm content:edit-collection-ids --recover.\n${error.message}\n${recoveryError.message}`,
				);
			}
		}
		throw error;
	} finally {
		if (journalCreated && completed) await io.rm(journal);
		await io.rm(lock);
	}
}

export async function recoverCollectionIdChange(directory = contentDirectory) {
	const lock = join(directory, lockName);
	let staleLock;
	try {
		staleLock = await fs.readFile(lock, 'utf8');
		const { pid } = JSON.parse(staleLock);
		if (!Number.isInteger(pid) || pid <= 0) throw new Error('Invalid migration lock; inspect it manually.');
		try {
			process.kill(pid, 0);
			throw new Error(`Migration process ${pid} may still be running. Stop it before recovery.`);
		} catch (error) {
			if (error.code !== 'ESRCH') throw error;
		}
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
	}
	if (staleLock !== undefined) {
		if ((await fs.readFile(lock, 'utf8')) !== staleLock) throw new Error('Migration lock changed; retry recovery.');
		await fs.rm(lock);
	}
	await fs.writeFile(lock, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 });
	try {
		const journal = join(directory, journalName);
		let saved;
		try {
			saved = await fs.readFile(journal, 'utf8');
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
		}
		if (saved !== undefined) {
			const { changes } = JSON.parse(saved);
			if (
				!Array.isArray(changes) ||
				changes.length > allowedFiles.size ||
				new Set(changes.map(({ file }) => file)).size !== changes.length ||
				changes.some(
					({ file, original, output, mode }) =>
						!allowedFiles.has(file) ||
						typeof original !== 'string' ||
						typeof output !== 'string' ||
						!Number.isInteger(mode) ||
						mode < 0 ||
						mode > permissionMask,
				)
			) {
				throw new Error('Invalid migration journal; inspect it manually.');
			}
			await restore(directory, changes, fs);
			const { content } = await loadContent(directory, { allowMigration: true });
			const errors = validateContent(content);
			if (errors.length) throw new Error(`Recovered files need review:\n${errors.join('\n')}`);
			await fs.rm(journal);
		}
	} finally {
		await fs.rm(lock);
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	try {
		const [mode, ...args] = process.argv.slice(2);
		if (mode === '--recover' && !args.length) {
			await recoverCollectionIdChange();
			console.log('Recovery complete. Review the content files before reopening the editor.');
		} else {
			const token = mode === '--apply' ? args.shift() : undefined;
			if (!['--preview', '--apply'].includes(mode)) throw new Error('Use --preview or --apply <preview-token>.');
			const operation = args.shift();
			const collectionName = args.shift();
			const plan = await planCollectionIdChange(collectionName, operation, args);
			if (mode === '--preview') {
				console.log(
					`Change: ${operation} ${collectionName} ${args.map((value) => JSON.stringify(value)).join(' ')}\nFiles: ${plan.changes.map(({ file }) => file).join(', ')}\nReferences updated: ${plan.affected.join(', ') || '(none)'}\nPreview token: ${plan.token}\nNo changes written. Close editors, then repeat with --apply <preview-token> instead of --preview.`,
				);
			} else {
				await applyCollectionIdChange(plan, token);
				console.log('Collection ID change applied and validated. Review the diff before reopening the editor.');
			}
		}
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
