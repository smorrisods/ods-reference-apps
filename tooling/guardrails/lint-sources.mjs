// Scan app and service sources explicitly so empty placeholder packages cannot skip boundary linting.
import { readdir } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceExtensions = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.cts', '.mts', '.tsx']);
// Generated output and installed packages are not authored workspace source.
const ignoredDirectories = new Set(['node_modules', 'dist', 'build', 'coverage', '.next', '.angular']);
const ignoredFiles = new Set([
	join(repositoryRoot, 'apps/react/public/mockServiceWorker.js'),
	join(repositoryRoot, 'apps/nextjs/public/mockServiceWorker.js'),
	join(repositoryRoot, 'apps/angular/public/mockServiceWorker.js'),
]);

async function findSourceFiles(directory) {
	const entries = await readdir(directory, { withFileTypes: true });
	const files = [];

	for (const entry of entries) {
		const path = join(directory, entry.name);

		if (entry.isDirectory()) {
				// Avoid linting generated or installed files while still descending through source folders.
			if (!ignoredDirectories.has(entry.name)) {
				files.push(...(await findSourceFiles(path)));
			}
		} else if (entry.isFile() && sourceExtensions.has(extname(entry.name)) && !ignoredFiles.has(path)) {
			files.push(path);
		}
	}

	return files;
}

const sourceFiles = (
	await Promise.all([findSourceFiles(join(repositoryRoot, 'apps')), findSourceFiles(join(repositoryRoot, 'services'))])
).flat();

if (sourceFiles.length === 0) {
	// Report the current placeholder limitation rather than presenting an empty scan as a pass.
	console.log('No app or service source files found; import-boundary lint will run when source is added.');
} else {
	const eslint = new ESLint({ cwd: repositoryRoot });
	const results = await eslint.lintFiles(sourceFiles);
	const formatter = await eslint.loadFormatter('stylish');
	const output = formatter.format(results);

	if (output) {
		console.log(output);
	}

	if (results.some((result) => result.errorCount > 0)) {
		// ESLint's formatter prints diagnostics; this status makes the caller fail in CI and scripts.
		process.exitCode = 1;
	} else {
		console.log(`Import-boundary lint passed for ${sourceFiles.length} source file(s).`);
	}
}
