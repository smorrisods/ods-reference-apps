import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

test('type drift check rejects a changed contract without modifying generated types', async () => {
	const root = fileURLToPath(new URL('../', import.meta.url));
	const generated = join(root, 'src/generated/openapi.d.ts');
	const before = await readFile(generated, 'utf8');
	const source = await readFile(join(root, 'openapi.yaml'), 'utf8');
	const changed = source.replace('id: { type: string, minLength: 1 }', 'id: { type: integer }');
	assert.notEqual(changed, source);
	const temp = await mkdtemp(join(tmpdir(), 'ods-api-drift-'));
	try {
		const contract = join(temp, 'openapi.yaml');
		await writeFile(contract, changed);
		const result = spawnSync('pnpm', ['exec', 'openapi-typescript', contract, '-o', generated, '--check'], {
			cwd: root,
			encoding: 'utf8',
		});
		if (result.error) throw result.error;
		assert.equal(result.status, 1, result.stderr);
		assert.equal(await readFile(generated, 'utf8'), before);
	} finally {
		await rm(temp, { recursive: true });
	}
});
