import { mkdir, writeFile } from 'node:fs/promises';
import { buildAppAssets } from './asset-pipeline.mjs';
import { loadContent } from './load-content.mjs';
import { createPageCopyDictionaries, createProgramAssetsModule } from './page-copy-module.mjs';
import { assetSyncDiagnostics, planAssetSync } from './sync-assets.mjs';

const appTargets = {
	react: new URL('../../apps/react/src/generated/program-assets.ts', import.meta.url),
	nextjs: new URL('../../apps/nextjs/src/generated/program-assets.ts', import.meta.url),
	angular: new URL('../../apps/angular/src/generated/program-assets.ts', import.meta.url),
};
const appName = process.argv[2];
const outputPath = appTargets[appName];

if (!outputPath) {
	throw new Error(`Choose an app to build shared content for: ${Object.keys(appTargets).join(', ')}`);
}

const { content } = await loadContent();
const output = createProgramAssetsModule(content);
const dictionaries = createPageCopyDictionaries(content);
const errors = assetSyncDiagnostics(await planAssetSync(content));
if (errors.length) {
	throw new Error(`Refusing to build app with unsynchronised shared assets:\n${errors.join('\n')}`);
}
const assetBuild = await buildAppAssets(content, appName);
for (const warning of assetBuild.warnings) console.warn(`Shared asset warning: ${warning}`);
await mkdir(new URL('./', outputPath), { recursive: true });
await writeFile(outputPath, output);
const dictionaryDirectory = new URL('./i18n/', outputPath);
await mkdir(dictionaryDirectory, { recursive: true });
for (const [locale, dictionary] of Object.entries(dictionaries)) {
	await writeFile(new URL(`${locale}.json`, dictionaryDirectory), `${JSON.stringify(dictionary, null, '\t')}\n`);
}
