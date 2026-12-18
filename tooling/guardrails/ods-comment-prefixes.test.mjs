import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyseSource, checkOdsTags, scanApps } from './ods-comment-prefixes.mjs';

test('validates comment prefix syntax, reasons, optional gap keys and occurrence locations', () => {
	const source = [
		'// ODS-WORKAROUND(DS-3012): handle autofill',
		'// ODS-GAP: no pagination component',
		'// ODS-GAP(DS-1234): no card variant',
		'// ODS-WORKAROUND: missing key',
		'// ODS-WORKAROUND(DS-X): invalid key',
		'// ODS-WORKAROUND(DS-12): ',
		'// ODS-GAP(DS-X): invalid key',
		'// ODS-GAP: ',
		'// ODS-GAP missing colon',
		'// ODS-GAP: first; ODS-GAP: second',
	].join('\n');
	const tags = analyseSource(source, 'example.ts');
	assert.deepEqual(
		tags.map(({ type, valid }) => [type, valid]),
		[
			['WORKAROUND', true],
			['GAP', true],
			['GAP', true],
			['WORKAROUND', false],
			['WORKAROUND', false],
			['WORKAROUND', false],
			['GAP', false],
			['GAP', false],
			['GAP', false],
			['GAP', true],
			['GAP', true],
		],
	);
	assert.deepEqual([tags[0].line, tags[0].column], [1, 4]);
	assert.deepEqual([tags[10].line, tags[10].column], [10, 20]);
});

test('scans actual script and JSX comments, not strings, JSX text or regular expressions', () => {
	const source = String.raw`
const text = "// ODS-GAP: string";
const pattern = /\/\/ ODS-GAP: regex/;
const app = <div title="ODS-GAP: attribute">ODS-GAP: text{/* ODS-GAP: JSX comment */}</div>;
// ODS-WORKAROUND(DS-42): script comment
`;
	const tags = analyseSource(source, 'example.tsx');
	assert.deepEqual(
		tags.map((tag) => [tag.type, tag.valid, tag.line]),
		[
			['GAP', true, 4],
			['WORKAROUND', true, 5],
		],
	);
});

test('scans CSS, SCSS and HTML comments without treating strings or attributes as comments', () => {
	const cases = [
		['example.css', '.example { content: "/* ODS-GAP: string */"; } /* ODS-GAP: CSS comment */', 'GAP'],
		['example.scss', '$x: "// ODS-GAP: string";\n// ODS-WORKAROUND(DS-7): Sass comment', 'WORKAROUND'],
		[
			'example.html',
			'<p title="<!-- ODS-GAP: attribute -->">ODS-GAP: text</p><![CDATA[ODS-GAP: CDATA]]><!-- ODS-GAP: HTML comment -->',
			'GAP',
		],
	];
	for (const [filename, source, type] of cases) {
		const tags = analyseSource(source, filename);
		assert.equal(tags.length, 1, filename);
		assert.equal(tags[0].type, type);
		assert.equal(tags[0].valid, true);
	}
});

test('surfaces errors when a source file containing a comment prefix cannot be parsed', () => {
	assert.throws(() => analyseSource('const value = ; // ODS-GAP: reason', 'example.ts'));
	assert.throws(() => analyseSource('.example { /* ODS-GAP: reason */', 'example.css'));
});

test('scans app source and root HTML, excludes test and generated files, and reports invalid occurrences', async () => {
	const root = await mkdtemp(join(tmpdir(), 'ods-tags-'));
	try {
		for (const app of ['react', 'nextjs', 'angular']) {
			await mkdir(join(root, 'apps', app, 'src'), { recursive: true });
		}
		await mkdir(join(root, 'apps/react/src/__tests__'));
		await mkdir(join(root, 'apps/react/src/generated'));
		await mkdir(join(root, 'apps/react/public'));
		await writeFile(join(root, 'apps/react/src/app.ts'), '// ODS-GAP: one\n// ODS-WORKAROUND: missing key\n');
		await writeFile(join(root, 'apps/react/src/app.test.ts'), '// ODS-GAP: ignored test\n');
		await writeFile(join(root, 'apps/react/src/app.spec.html'), '<!-- ODS-GAP: ignored template test -->\n');
		await writeFile(join(root, 'apps/react/src/app.generated.ts'), '// ODS-GAP: ignored generated file\n');
		await writeFile(join(root, 'apps/react/src/app.generated.css'), '/* ODS-GAP: ignored generated CSS */\n');
		await writeFile(join(root, 'apps/react/src/__tests__/example.ts'), '// ODS-GAP: ignored test directory\n');
		await writeFile(join(root, 'apps/react/src/generated/example.ts'), '// ODS-GAP: ignored generated file\n');
		await writeFile(join(root, 'apps/react/public/mockServiceWorker.js'), '// ODS-GAP: ignored public asset\n');
		await writeFile(join(root, 'apps/react/index.html'), '<!-- ODS-GAP(DS-3): missing variant -->\n');
		await writeFile(join(root, 'apps/angular/src/app.scss'), '// ODS-WORKAROUND(DS-4): fix component\n');
		await writeFile(join(root, 'apps/nextjs/src/app.ts'), 'const text = "ODS-GAP: not a comment";\n');

		const tags = await scanApps(root);
		assert.equal(tags.length, 4);
		const messages = [];
		const errors = [];
		const status = await checkOdsTags(root, {
			log: (message) => messages.push(message),
			error: (message) => errors.push(message),
		});
		assert.equal(status, 1);
		assert.deepEqual(messages, [
			'react: 1 workarounds, 2 gaps',
			'nextjs: 0 workarounds, 0 gaps',
			'angular: 1 workarounds, 0 gaps',
		]);
		assert.match(errors[0], /apps[/\\]react[/\\]src[/\\]app\.ts:2:4: expected ODS-WORKAROUND/);
		assert.equal(errors[1], '1 invalid ODS comment prefix(es).');

		const tooling = join(root, 'tooling', 'guardrails');
		await mkdir(tooling, { recursive: true });
		for (const file of ['ods-tags.mjs', 'check-ods-tags.mjs']) {
			await copyFile(fileURLToPath(new URL(file, import.meta.url)), join(tooling, file));
		}
		await symlink(
			fileURLToPath(new URL('../../node_modules', import.meta.url)),
			join(root, 'node_modules'),
			'junction',
		);
		const result = spawnSync(process.execPath, [join(tooling, 'check-ods-tags.mjs')], { encoding: 'utf8' });
		if (result.error) throw result.error;
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, /react: 1 workarounds, 2 gaps/);
		assert.match(result.stderr, /1 invalid ODS comment prefix\(es\)\./);
	} finally {
		await rm(root, { recursive: true, force: true });
	}
});
