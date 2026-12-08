import { readFile } from 'node:fs/promises';
import { validateAssetFiles } from './asset-pipeline.mjs';
import { validateEditorConfig } from './editor-config.mjs';
import { assetSyncDiagnostics, planAssetSync } from './sync-assets.mjs';
import { validateContent } from './validate.mjs';

const path = new URL('../../content/data.json', import.meta.url);
let content;
try {
	content = JSON.parse(await readFile(path, 'utf8'));
} catch (error) {
	console.error(`Cannot read content/data.json: ${error.message}`);
	process.exitCode = 1;
}

if (content !== undefined) {
	const errors = validateContent(content);
	if (errors.length === 0) {
		errors.push(...(await validateAssetFiles(content)).errors);
		errors.push(...assetSyncDiagnostics(await planAssetSync(content)));
	}
	errors.push(...(await validateEditorConfig()));
	if (errors.length > 0) {
		console.error(`Content validation failed:\n${errors.join('\n')}`);
		process.exitCode = 1;
	} else {
		console.log('Content validation passed.');
	}
}
