import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createContentModule } from './content-module.mjs';

const sourcePath = new URL('../../../content/data.json', import.meta.url);
const outputPath = new URL('../src/generated/content.ts', import.meta.url);
const content = JSON.parse(await readFile(sourcePath, 'utf8'));
const contentModule = createContentModule(content);

await mkdir(new URL('../src/generated/', import.meta.url), { recursive: true });
await writeFile(outputPath, contentModule);
