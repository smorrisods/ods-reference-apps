import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function lint(message) {
	const result = spawnSync('pnpm', ['exec', 'commitlint'], { input: message, encoding: 'utf8' });
	if (result.error) throw result.error;
	return result;
}

test('accepts conventional messages with and without a body', () => {
	for (const message of ['docs: update guidance', 'docs(readme): update guidance\n\nExplain the change.\n']) {
		const result = lint(message);
		assert.equal(result.status, 0, result.stdout + result.stderr);
	}
});

test('rejects invalid types and subject casing', () => {
	for (const message of ['unknown: update guidance', 'docs: Update guidance']) {
		const result = lint(message);
		assert.equal(result.status, 1, result.stdout + result.stderr);
	}
});

test('accepts 100-character headers and body lines but rejects longer ones', () => {
	const header = `docs: ${'a'.repeat(94)}`;
	for (const [message, status] of [
		[header, 0],
		[`${header}a`, 1],
		[`docs: update guidance\n\n${'a'.repeat(100)}`, 0],
		[`docs: update guidance\n\n${'a'.repeat(101)}`, 1],
	]) {
		const result = lint(message);
		assert.equal(result.status, status, result.stdout + result.stderr);
	}
});
