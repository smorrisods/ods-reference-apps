import createDOMPurify from 'dompurify';
import { fileTypeFromBuffer } from 'file-type';
import { JSDOM } from 'jsdom';
import { lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDirectory = fileURLToPath(new URL('../../content/assets/', import.meta.url));
const svgNamespace = 'http://www.w3.org/2000/svg';
const maxAssetBytes = 1024 * 1024;
const allowedFormats = new Map([
	['.jpg', 'image/jpeg'],
	['.jpeg', 'image/jpeg'],
	['.png', 'image/png'],
	['.webp', 'image/webp'],
]);
const allowedSvgTags = [
	'svg',
	'g',
	'path',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polyline',
	'polygon',
	'title',
	'desc',
];
const allowedSvgAttributes = [
	'xmlns',
	'width',
	'height',
	'viewBox',
	'x',
	'y',
	'cx',
	'cy',
	'r',
	'rx',
	'ry',
	'x1',
	'x2',
	'y1',
	'y2',
	'd',
	'points',
	'fill',
	'fill-rule',
	'fill-opacity',
	'stroke',
	'stroke-width',
	'stroke-linecap',
	'stroke-linejoin',
	'stroke-opacity',
	'opacity',
	'transform',
];
const allowedSvgAttributeNames = new Set(allowedSvgAttributes.map((attribute) => attribute.toLowerCase()));
const safePaints = new Set(['none', 'currentColor', 'transparent', 'black', 'white', 'red', 'green', 'blue']);
const safeHexColour = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const dom = new JSDOM('');
const purifier = createDOMPurify(dom.window);
const appAssetDirectories = {
	react: new URL('../../apps/react/public/media/', import.meta.url),
	nextjs: new URL('../../apps/nextjs/public/media/', import.meta.url),
	angular: new URL('../../apps/angular/public/media/', import.meta.url),
};

function sourcePathFromPublicUrl(publicUrl, assetsDirectory = sourceDirectory) {
	if (typeof publicUrl !== 'string' || !publicUrl.startsWith('/media/')) {
		throw new Error('asset URL must start with /media/.');
	}

	const segments = publicUrl.slice('/media/'.length).split('/');
	const decodedSegments = [];
	for (const segment of segments) {
		let decoded;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			throw new Error('asset URL contains invalid percent encoding.');
		}
		if (
			!decoded ||
			decoded === '.' ||
			decoded === '..' ||
			decoded.startsWith('.') ||
			/[\\/\u0000-\u001f?#]/.test(decoded)
		) {
			throw new Error('asset URL contains an unsafe path segment.');
		}
		decodedSegments.push(decoded);
	}

	const path = resolve(assetsDirectory, ...decodedSegments);
	const pathFromSource = relative(assetsDirectory, path);
	if (pathFromSource === '..' || pathFromSource.startsWith(`..${sep}`) || pathFromSource.startsWith(sep)) {
		throw new Error('asset URL resolves outside content/assets/.');
	}
	return { path, relativePath: decodedSegments.join('/') };
}

function safePaintValue(value) {
	return safePaints.has(value) || safeHexColour.test(value);
}

export function sanitizeSvg(markup, name = 'SVG asset') {
	const sanitized = purifier.sanitize(markup, {
		ALLOWED_TAGS: allowedSvgTags,
		ALLOWED_ATTR: allowedSvgAttributes,
		ALLOW_DATA_ATTR: false,
		SAFE_FOR_XML: true,
	});
	const changed = purifier.removed.some(
		({ element, attribute }) => element?.localName !== 'body' || attribute !== undefined,
	);
	const document = new dom.window.DOMParser().parseFromString(sanitized, 'image/svg+xml');
	if (document.querySelector('parsererror')) {
		throw new Error(`${name} is not valid SVG after sanitization.`);
	}

	const root = document.documentElement;
	if (root.localName !== 'svg' || root.namespaceURI !== svgNamespace) {
		throw new Error(`${name} must have an SVG root element.`);
	}

	for (const element of [root, ...root.querySelectorAll('*')]) {
		if (element.namespaceURI !== svgNamespace || !allowedSvgTags.includes(element.localName)) {
			throw new Error(`${name} contains an unsupported SVG element.`);
		}
		for (const attribute of element.attributes) {
			const attributeName = attribute.name.toLowerCase();
			if (!allowedSvgAttributeNames.has(attributeName)) {
				throw new Error(`${name} contains an unsupported SVG attribute: ${attribute.name}.`);
			}
			if (['fill', 'stroke'].includes(attributeName) && !safePaintValue(attribute.value)) {
				throw new Error(`${name} uses an unsupported paint value in ${attribute.name}.`);
			}
		}
	}

	return { content: sanitized, changed };
}

export async function listSourceFiles(directory, relativeDirectory = '') {
	const entries = await readdir(directory, { withFileTypes: true });
	const files = [];
	for (const entry of entries) {
		const relativePath = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name;
		const path = resolve(directory, entry.name);
		if (entry.isSymbolicLink()) {
			files.push({ path, relativePath, error: 'symbolic links are not allowed in content/assets/' });
		} else if (entry.isDirectory()) {
			files.push(...(await listSourceFiles(path, relativePath)));
		} else if (entry.isFile()) {
			files.push({ path, relativePath });
		} else {
			files.push({ path, relativePath, error: 'asset must be a regular file.' });
		}
	}
	return files;
}

export async function validateAssetFiles(content, { assetsDirectory = sourceDirectory } = {}) {
	const errors = [];
	const warnings = [];
	let sourceFiles;
	try {
		const rootInfo = await lstat(assetsDirectory);
		if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) {
			return { errors: ['content/assets/: asset source must be a real directory.'], warnings: [] };
		}
		sourceFiles = await listSourceFiles(assetsDirectory);
	} catch (error) {
		if (error.code === 'ENOENT' && content.assets.length === 0) {
			return { errors, warnings, preparedAssets: [] };
		}
		return { errors: [`content/assets/: ${error.message}`], warnings: [] };
	}

	const sourceByPath = new Map(sourceFiles.map((file) => [file.path, file]));
	const referencedPaths = new Set();
	const preparedAssets = [];
	for (const [index, asset] of content.assets.entries()) {
		let sourcePath;
		let relativePath;
		try {
			({ path: sourcePath, relativePath } = sourcePathFromPublicUrl(asset.src, assetsDirectory));
		} catch (error) {
			errors.push(`/assets/${index}/src: ${error.message}`);
			continue;
		}

		const sourceFile = sourceByPath.get(sourcePath);
		if (!sourceFile || sourceFile.error) {
			errors.push(`/assets/${index}/src: ${sourceFile?.error ?? 'referenced file does not exist in content/assets/.'}`);
			continue;
		}
		referencedPaths.add(sourcePath);

		const extension = extname(relativePath).toLowerCase();
		if (extension !== '.svg' && !allowedFormats.has(extension)) {
			errors.push(`/assets/${index}/src: unsupported image format; use JPEG, PNG, WebP or SVG.`);
			continue;
		}

		try {
			const metadata = await lstat(sourcePath);
			if (!metadata.isFile() || metadata.isSymbolicLink()) {
				errors.push(`/assets/${index}/src: referenced asset must be a regular file.`);
				continue;
			}
			if (metadata.size === 0 || metadata.size > maxAssetBytes) {
				errors.push(`/assets/${index}/src: source image must be between 1 byte and 1 MB.`);
				continue;
			}

			const bytes = await readFile(sourcePath);
			if (extension === '.svg') {
				const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
				const sanitized = sanitizeSvg(source, asset.src);
				if (sanitized.changed) {
					warnings.push(`${asset.src}: active or unsupported SVG markup was removed before bundling.`);
				}
				preparedAssets.push({ relativePath, bytes: Buffer.from(sanitized.content) });
				continue;
			}

			const detected = await fileTypeFromBuffer(bytes);
			if (!detected || detected.mime !== allowedFormats.get(extension)) {
				errors.push(
					`/assets/${index}/src: file contents do not match the ${extension.slice(1).toUpperCase()} extension.`,
				);
				continue;
			}
			preparedAssets.push({ relativePath, bytes });
		} catch (error) {
			errors.push(`/assets/${index}/src: ${error.message}`);
		}
	}

	for (const file of sourceFiles) {
		if (file.error) {
			errors.push(`/content/assets/${file.relativePath}: ${file.error}`);
		} else if (!referencedPaths.has(file.path)) {
			errors.push(`/content/assets/${file.relativePath}: asset is not registered in content/assets.json.`);
		}
	}

	return { errors, warnings, preparedAssets };
}

export async function buildAppAssets(content, appName, options = {}) {
	const outputDirectory = options.outputDirectory
		? resolve(options.outputDirectory)
		: appAssetDirectories[appName]
			? fileURLToPath(appAssetDirectories[appName])
			: undefined;
	if (!outputDirectory)
		throw new Error(`Choose an app to build shared assets for: ${Object.keys(appAssetDirectories).join(', ')}`);

	const { errors, warnings, preparedAssets } = await validateAssetFiles(content, options);
	if (errors.length > 0) throw new Error(`Refusing to build app with invalid shared assets:\n${errors.join('\n')}`);

	await rm(outputDirectory, { recursive: true, force: true });
	await mkdir(outputDirectory, { recursive: true });
	for (const asset of preparedAssets) {
		const path = resolve(outputDirectory, asset.relativePath);
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, asset.bytes);
	}
	return { outputDirectory, warnings, files: preparedAssets.map(({ relativePath }) => relativePath) };
}
