import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createPageCopyModule } from './page-copy-module.mjs';

const appTargets = {
	react: new URL('../../apps/react/src/generated/page-copy.ts', import.meta.url),
	nextjs: new URL('../../apps/nextjs/src/generated/page-copy.ts', import.meta.url),
	angular: new URL('../../apps/angular/src/generated/page-copy.ts', import.meta.url),
};
const appName = process.argv[2];
const outputPath = appTargets[appName];

if (!outputPath) {
	throw new Error(`Choose an app to build shared content for: ${Object.keys(appTargets).join(', ')}`);
}

const sourcePath = new URL('../../content/data.json', import.meta.url);
const content = JSON.parse(await readFile(sourcePath, 'utf8'));
const output = createPageCopyModule(content);
await mkdir(new URL('./', outputPath), { recursive: true });
await writeFile(outputPath, output);
