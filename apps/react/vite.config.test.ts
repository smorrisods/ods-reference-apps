import { describe, expect, it } from 'vitest';
import { rebaseOdsFonts } from './vite.config';

describe('ODS demo font paths', () => {
	const id = '/node_modules/@ongov/ontario-design-system-component-library/dist/esm/index.js';
	const code = 'url("../../../fonts/open-sans/font.woff2")';

	it.each(['/', '/examples/react/'])('places shadow-style fonts under the %s build base', (base) => {
		expect(rebaseOdsFonts(code, id, base)).toBe(`url("${base}assets/fonts/open-sans/font.woff2")`);
	});

	it('does not rewrite unrelated modules', () => {
		expect(rebaseOdsFonts(code, '/src/other.js', '/examples/react/')).toBeUndefined();
	});
});
