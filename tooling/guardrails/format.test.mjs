import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('formats Angular control flow as an Angular template', () => {
	const result = spawnSync('pnpm', ['exec', 'prettier', '--stdin-filepath', 'apps/angular/src/app/example.html'], {
		input: '<main>\n@if (ready) {\n<p>Ready</p>\n}\n</main>\n',
		encoding: 'utf8',
	});
	if (result.error) throw result.error;
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, '<main>\n\t@if (ready) {\n\t\t<p>Ready</p>\n\t}\n</main>\n');
});
