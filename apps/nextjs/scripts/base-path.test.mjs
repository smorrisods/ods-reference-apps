import { describe, expect, it } from 'vitest';
import { normalizeBasePath, parseBuildArgs } from './base-path.mjs';

describe('Next.js build base', () => {
	it.each([
		[[], ''],
		[['--base=/'], ''],
		[['--base=/examples/nextjs'], '/examples/nextjs'],
		[['--base=/examples/nextjs/'], '/examples/nextjs'],
	])('normalizes %s to %s', (args, expected) => {
		expect(parseBuildArgs(args)).toBe(expected);
	});

	it.each([
		[''],
		['--base='],
		['--base=relative'],
		['--base=//'],
		['--base=/examples//nextjs'],
		['--base=/examples/nextjs//'],
		['--base=/examples/../nextjs'],
		['--base=/examples/./nextjs'],
		['--base=/examples/nextjs?x=1'],
		['--base=/examples/nextjs#hash'],
		['--other=/examples'],
		['--base=/examples', '--extra'],
	])('rejects invalid arguments %s', (...args) => {
		expect(() => parseBuildArgs(args)).toThrow();
	});

	it('rejects an invalid directly configured base', () => {
		expect(() => normalizeBasePath('/bad path')).toThrow();
	});
});
