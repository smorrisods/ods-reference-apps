import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { Parser } from 'htmlparser2';
import postcss from 'postcss';
import scss from 'postcss-scss';
import { parseForESLint } from '@typescript-eslint/parser';

const appNames = ['react', 'nextjs', 'angular'];
const scriptExtensions = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.cts', '.mts', '.tsx']);
const extensions = new Set([...scriptExtensions, '.css', '.scss', '.html']);
const ignoredDirectories = new Set([
	'node_modules',
	'dist',
	'build',
	'coverage',
	'generated',
	'__generated__',
	'test',
	'tests',
	'__tests__',
	'__mocks__',
	'e2e',
	'__snapshots__',
	'fixtures',
	'__fixtures__',
]);
const testFile = /(?:^|\.)(?:test|spec)\.(?:[cm]?[jt]sx?|css|scss|html)$/i;
const generatedFile = /\.generated\.(?:[cm]?[jt]sx?|css|scss|html)$/i;

function commentsIn(source, filename) {
	const extension = extname(filename);
	const comments = [];

	if (scriptExtensions.has(extension)) {
		const { ast } = parseForESLint(source, {
			filePath: filename,
			sourceType: 'module',
			ecmaFeatures: { jsx: !['.ts', '.cts', '.mts'].includes(extension) },
			comment: true,
			range: true,
		});
		for (const comment of ast.comments) {
			const [start, end] = comment.range;
			comments.push({ offset: start + 2, text: source.slice(start + 2, end - (comment.type === 'Block' ? 2 : 0)) });
		}
	} else if (extension === '.css' || extension === '.scss') {
		const root =
			extension === '.scss' ? scss.parse(source, { from: filename }) : postcss.parse(source, { from: filename });
		root.walkComments((comment) => {
			const start = comment.source.start.offset;
			const end = comment.source.end.offset;
			comments.push({ offset: start + 2, text: source.slice(start + 2, end - (comment.raws.inline ? 0 : 2)) });
		});
	} else {
		const parser = new Parser({
			oncomment(text) {
				if (source.startsWith('<!--', parser.startIndex)) {
					comments.push({ offset: parser.startIndex + 4, text });
				}
			},
		});
		parser.end(source);
	}

	return comments;
}

export function analyseSource(source, filename) {
	if (!source.includes('ODS-')) return [];

	const prefixes = [];
	for (const comment of commentsIn(source, filename)) {
		const pattern = /\bODS-(WORKAROUND|GAP)\b/g;
		for (const match of comment.text.matchAll(pattern)) {
			const type = match[1];
			const remainder = comment.text.slice(match.index + match[0].length).split(/\r\n|[\r\n]/, 1)[0];
			const valid =
				type === 'WORKAROUND' ? /^\(DS-\d+\):\s*\S/.test(remainder) : /^(?:\(DS-\d+\))?:\s*\S/.test(remainder);
			const offset = comment.offset + match.index;
			const preceding = source.slice(0, offset);
			const lines = preceding.split(/\r\n|[\r\n]/);
			const line = lines.length;
			const column = lines[lines.length - 1].length + 1;
			prefixes.push({ type, valid, line, column });
		}
	}
	return prefixes;
}

async function sourceFiles(directory) {
	const files = [];
	const entries = await readdir(directory, { withFileTypes: true });
	for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
		const path = join(directory, entry.name);
		if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
			files.push(...(await sourceFiles(path)));
		} else if (
			entry.isFile() &&
			extensions.has(extname(entry.name)) &&
			!testFile.test(entry.name) &&
			!generatedFile.test(entry.name)
		) {
			files.push(path);
		}
	}
	return files;
}

export async function scanApps(repositoryRoot) {
	const results = [];
	for (const app of appNames) {
		const appRoot = join(repositoryRoot, 'apps', app);
		const files = await sourceFiles(join(appRoot, 'src'));
		const index = join(appRoot, 'index.html');
		let indexSource;
		try {
			indexSource = await readFile(index, 'utf8');
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
		}
		if (indexSource !== undefined) {
			results.push(
				...analyseSource(indexSource, index).map((tag) => ({ ...tag, app, path: relative(repositoryRoot, index) })),
			);
		}
		for (const file of files) {
			const source = await readFile(file, 'utf8');
			results.push(
				...analyseSource(source, file).map((tag) => ({ ...tag, app, path: relative(repositoryRoot, file) })),
			);
		}
	}
	return results;
}

export async function checkOdsTags(repositoryRoot, output = console) {
	const tags = await scanApps(repositoryRoot);
	for (const app of appNames) {
		const appTags = tags.filter((tag) => tag.app === app);
		output.log(
			`${app}: ${appTags.filter((tag) => tag.type === 'WORKAROUND').length} workarounds, ${appTags.filter((tag) => tag.type === 'GAP').length} gaps`,
		);
	}

	const invalid = tags.filter((tag) => !tag.valid);
	for (const tag of invalid) {
		const expected =
			tag.type === 'WORKAROUND' ? 'ODS-WORKAROUND(DS-1234): reason' : 'ODS-GAP: reason or ODS-GAP(DS-1234): reason';
		output.error(`${tag.path}:${tag.line}:${tag.column}: expected ${expected}`);
	}

	if (invalid.length > 0) output.error(`${invalid.length} invalid ODS comment prefix(es).`);
	return invalid.length > 0 ? 1 : 0;
}
