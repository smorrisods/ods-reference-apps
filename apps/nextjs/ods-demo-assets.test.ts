import { expect, it } from 'vitest';
import rebaseOdsDemoAssets from './scripts/ods-demo-assets.cjs';

it.each(['', '/examples/nextjs'])('rebases ODS theme and shadow font URLs for %s', (basePath) => {
	const source = 'url("/assets/fonts/a.woff2") url("../../../fonts/b.woff2")';
	const result = rebaseOdsDemoAssets.call({ getOptions: () => ({ basePath }) }, source);
	expect(result).toBe(`url("${basePath}/assets/fonts/a.woff2") url("${basePath}/assets/fonts/b.woff2")`);
});
