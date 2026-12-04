import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { getBase, getTarget } from './targets.mjs';

const target = getTarget(process.env.ODS_E2E_APP);
const base = getBase(target.name, process.env.ODS_E2E_PROFILE);
await access(resolve(target.root, target.output, 'index.html'));
const server = await preview({
	configFile: false,
	root: target.root,
	base,
	build: { outDir: resolve(target.root, target.output) },
	preview: { host: '127.0.0.1', port: target.port, strictPort: true },
});

process.once('SIGINT', async () => {
	try {
		await server.close();
	} catch (error) {
		console.error(error);
		process.exitCode = 1;
	}
});
