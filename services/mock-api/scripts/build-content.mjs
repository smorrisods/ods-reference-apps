import { mkdir, writeFile } from 'node:fs/promises';
import { loadContent } from '../../../tooling/content/load-content.mjs';
import { createContentModule } from './content-module.mjs';

const outputPath = new URL('../src/generated/content.ts', import.meta.url);
const { content } = await loadContent();
const contentModule = createContentModule(content);

await mkdir(new URL('../src/generated/', import.meta.url), { recursive: true });
await writeFile(outputPath, contentModule);
