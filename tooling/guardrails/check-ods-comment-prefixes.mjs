import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkOdsTags } from './ods-tags.mjs';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
process.exitCode = await checkOdsTags(repositoryRoot);
