import { randomUUID } from 'node:crypto';
import { chmod, lstat, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { format } from 'prettier';
import { listSourceFiles, validateAssetFiles } from './asset-pipeline.mjs';
import { validateContent } from './validate.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// Use a mask/filter to keep the file's existing read, write and execute permissions.
const permissionMask = 0o777;

export function assetSyncDiagnostics(plan) {
	if (plan.errors.length) {
		return [...plan.errors, 'Resolve the asset errors above, then run pnpm content:sync-assets.'];
	}
	return plan.changed ? ['Shared asset metadata differs from content/data.json; run pnpm content:sync-assets.'] : [];
}

async function readMetadata(metadataDirectory, relativePath) {
	const parts = [...relativePath.split('/').slice(0, -1), `${relativePath.split('/').at(-1)}.json`];
	let path = metadataDirectory;
	for (const [index, part] of parts.entries()) {
		path = join(path, part);
		const info = await lstat(path);
		if (info.isSymbolicLink() || (index < parts.length - 1 ? !info.isDirectory() : !info.isFile())) {
			throw new Error('metadata must be a regular file in real directories, without symbolic links');
		}
	}
	return JSON.parse(await readFile(path, 'utf8'));
}

export async function planAssetSync(content, options = {}) {
	const assetsDirectory = options.assetsDirectory ?? join(root, 'content/assets');
	const metadataDirectory = options.metadataDirectory ?? join(root, '.sveltia/media/content/assets');
	const errors = validateContent(content);
	if (errors.length) return { errors, assets: [], removed: [], changed: false };

	let files;
	try {
		let info;
		try {
			info = await lstat(assetsDirectory);
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
		}
		if (info && (!info.isDirectory() || info.isSymbolicLink())) {
			throw new Error(`${assetsDirectory} must be a real directory`);
		}
		files = info ? await listSourceFiles(assetsDirectory) : [];
		if (files.length) {
			const metadataInfo = await lstat(metadataDirectory);
			if (!metadataInfo.isDirectory() || metadataInfo.isSymbolicLink()) {
				throw new Error(`${metadataDirectory} must be a real directory`);
			}
		}
	} catch (error) {
		return {
			errors: [`Cannot scan asset or metadata directory: ${error.message}`],
			assets: [],
			removed: [],
			changed: false,
		};
	}

	const byId = new Map(content.assets.map((asset) => [asset.id, asset]));
	const byPath = new Map(content.assets.map((asset) => [asset.src, asset]));
	const ids = new Set();
	const paths = new Set();
	const assets = [];
	const removed = [];
	for (const file of files.sort((a, b) =>
		a.relativePath < b.relativePath ? -1 : a.relativePath > b.relativePath ? 1 : 0,
	)) {
		if (file.error) {
			errors.push(`/content/assets/${file.relativePath}: ${file.error}`);
			continue;
		}
		const src = `/media/${file.relativePath.split('/').map(encodeURIComponent).join('/')}`;
		paths.add(src);
		let metadata;
		try {
			metadata = await readMetadata(metadataDirectory, file.relativePath);
		} catch (error) {
			errors.push(`${file.relativePath}: cannot read Sveltia metadata: ${error.message}`);
			continue;
		}
		const fields = metadata?.fields;
		const missing = ['assetId', 'altEn', 'altFr'].filter(
			(name) => typeof fields?.[name] !== 'string' || !fields[name].trim(),
		);
		if (missing.length) {
			errors.push(`${file.relativePath}: missing metadata fields: ${missing.join(', ')}`);
			continue;
		}
		const invalid = ['source', 'rights'].filter(
			(name) => fields[name] !== undefined && typeof fields[name] !== 'string',
		);
		if (invalid.length) {
			errors.push(`${file.relativePath}: optional metadata fields must be strings: ${invalid.join(', ')}`);
			continue;
		}
		const id = fields.assetId;
		if (ids.has(id)) errors.push(`${file.relativePath}: duplicate asset ID ${id}`);
		ids.add(id);
		const previous = byId.get(id);
		const previousAtPath = byPath.get(src);
		if (previous && previous.src !== src) {
			errors.push(`${id}: path changed from ${previous.src} to ${src}; review and update the registry explicitly`);
		}
		if (previousAtPath && previousAtPath.id !== id) {
			errors.push(`${src}: ID changed from ${previousAtPath.id} to ${id}; review and update the registry explicitly`);
		}
		assets.push({
			id,
			src,
			alt: { en: fields.altEn, fr: fields.altFr },
			source: fields.source ?? '',
			rights: fields.rights ?? '',
		});
	}
	for (const asset of content.assets) {
		if (!ids.has(asset.id) && !paths.has(asset.src)) {
			removed.push(asset);
			const programs = content.programs.filter((program) => (program.imageAssetIds ?? []).includes(asset.id));
			if (programs.length) {
				errors.push(
					`${asset.id}: missing image is used by programs ${programs.map((program) => program.id).join(', ')}; remove those references first`,
				);
			} else if (!options.previewRemovals && !options.removeIds?.includes(asset.id)) {
				errors.push(
					`${asset.id}: registered asset ${asset.src} is missing; preview removal with pnpm content:sync-assets --preview-removals`,
				);
			}
		}
	}
	for (const id of options.removeIds ?? []) {
		if (!removed.some((asset) => asset.id === id))
			errors.push(`${id}: no missing registered asset matches this removal`);
	}

	const originalOrder = new Map(content.assets.map((asset, index) => [asset.id, index]));
	assets.sort((a, b) => (originalOrder.get(a.id) ?? Infinity) - (originalOrder.get(b.id) ?? Infinity));
	const result = { ...content, assets };
	if (!errors.length) {
		errors.push(...validateContent(result));
		if (!errors.length) errors.push(...(await validateAssetFiles(result, { assetsDirectory })).errors);
	}
	return { errors, assets, removed, changed: JSON.stringify(content.assets) !== JSON.stringify(assets) };
}

export async function syncAssets(options = {}) {
	const contentPath = options.contentPath ?? join(root, 'content/data.json');
	const info = await lstat(contentPath);
	if (!info.isFile() || info.isSymbolicLink())
		throw new Error('content/data.json must be a regular file, not a symlink');
	const original = await readFile(contentPath, 'utf8');
	const content = JSON.parse(original);
	const plan = await planAssetSync(content, { ...options, previewRemovals: false });
	if (plan.errors.length) throw new Error(`Asset synchronisation failed:\n${plan.errors.join('\n')}`);
	if (!plan.changed) return false;

	content.assets = plan.assets;
	const output = await format(JSON.stringify(content), { parser: 'json', useTabs: true, tabWidth: 2, printWidth: 120 });
	const temporary = join(dirname(contentPath), `.asset-sync-${randomUUID()}.tmp`);
	let created = false;
	try {
		await writeFile(temporary, output, { flag: 'wx', mode: info.mode & permissionMask });
		created = true;
		await chmod(temporary, info.mode & permissionMask);
		if ((await readFile(contentPath, 'utf8')) !== original) {
			throw new Error('content/data.json changed during synchronisation; no changes were written');
		}
		await rename(temporary, contentPath);
	} finally {
		if (created) await rm(temporary, { force: true });
	}
	return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const args = process.argv.slice(2);
	if (
		(args[0] === '--preview-removals' && args.length !== 1) ||
		(args[0] === '--remove-missing' && args.length < 2) ||
		(args.length && !['--preview-removals', '--remove-missing'].includes(args[0]))
	) {
		console.error('Usage: pnpm content:sync-assets [--preview-removals | --remove-missing <asset-id>...]');
		process.exitCode = 1;
	} else {
		try {
			if (args[0] === '--preview-removals') {
				const content = JSON.parse(await readFile(join(root, 'content/data.json'), 'utf8'));
				const plan = await planAssetSync(content, { previewRemovals: true });
				console.log(
					plan.removed.length
						? `Missing asset records:\n${plan.removed.map(({ id, src }) => `- ${id}: ${src}`).join('\n')}\nNo changes written. After review, run pnpm content:sync-assets --remove-missing <asset-id>... to apply.`
						: 'No missing asset records to remove. No changes written.',
				);
				if (plan.errors.length) throw new Error(`Asset removal preview found errors:\n${plan.errors.join('\n')}`);
			} else {
				console.log(
					(await syncAssets({ removeIds: args[0] === '--remove-missing' ? args.slice(1) : [] }))
						? 'Shared asset registry updated. Review content/data.json.'
						: 'Shared asset registry is up to date.',
				);
			}
		} catch (error) {
			console.error(error.message);
			process.exitCode = 1;
		}
	}
}
