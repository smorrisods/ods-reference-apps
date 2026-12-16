import { validateContent } from './validate.mjs';

const translationKeys = {
	common: {
		applicationViews: 'applicationViews',
		language: 'languageLabel',
	},
	programs: {
		title: 'programTitle',
		refresh: 'refreshPrograms',
		loading: 'loadingPrograms',
		loadError: 'loadError',
		empty: 'emptyPrograms',
		search: 'searchPrograms',
		day: 'filterDay',
		allDays: 'allDays',
		cost: 'filterCost',
		allCosts: 'allCosts',
		sort: 'sortPrograms',
		sortRecommended: 'sortRecommended',
		sortPopular: 'sortPopular',
		applyFilters: 'applyFilters',
		clearFilters: 'clearFilters',
		noMatches: 'noMatchingPrograms',
		available: 'availablePrograms',
		scheduleTimeZone: 'scheduleTimeZone',
	},
	navigation: {
		apiDiagnostics: 'apiDiagnostics',
	},
};

function assertValidContent(content) {
	const errors = validateContent(content);
	if (errors.length > 0) {
		throw new Error(`Refusing to build app with invalid shared content:\n${errors.join('\n')}`);
	}
}

export function createPageCopyDictionaries(content) {
	assertValidContent(content);
	const mappedFields = Object.values(translationKeys).flatMap((group) => Object.values(group));
	const missing = mappedFields.filter((field) => !Object.hasOwn(content.pageCopy, field));
	const unmapped = Object.keys(content.pageCopy).filter((field) => !mappedFields.includes(field));
	if (missing.length || unmapped.length) {
		throw new Error(
			`Page-copy translation mapping must match the source. Missing: ${missing.join(', ') || '(none)'}. Unmapped: ${unmapped.join(', ') || '(none)'}.`,
		);
	}
	return Object.fromEntries(
		['en', 'fr'].map((locale) => [
			locale,
			Object.fromEntries(
				Object.entries(translationKeys).map(([namespace, fields]) => [
					namespace,
					Object.fromEntries(
						Object.entries(fields).map(([key, sourceField]) => [key, content.pageCopy[sourceField][locale]]),
					),
				]),
			),
		]),
	);
}

export function createAssetsModule(content) {
	assertValidContent(content);
	const assets = content.assets.map(({ id, src, alt }) => [id, { src, alt }]);
	return `export const assets: Record<string, { src: string; alt: { en: string; fr: string } } | undefined> = Object.fromEntries(${JSON.stringify(assets, null, '\t')});\n\nexport function requireAsset(id: string) {\n\tconst asset = Object.hasOwn(assets, id) ? assets[id] : undefined;\n\tif (!asset) throw new Error(\`Shared asset not found: \${id}\`);\n\treturn asset;\n}\n`;
}
