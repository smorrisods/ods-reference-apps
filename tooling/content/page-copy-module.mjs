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

export function createPageCopyModule(content) {
	assertValidContent(content);
	const programAssets = Object.fromEntries(
		content.programs.map((program) => [
			program.id,
			content.assets
				.filter((asset) => (program.imageAssetIds ?? []).includes(asset.id))
				.map(({ src, alt }) => ({ src, alt })),
		]),
	);
	return `const pageCopy = ${JSON.stringify(content.pageCopy, null, '\t')} as const;\nexport const programAssets: Record<string, { src: string; alt: { en: string; fr: string } }[]> = ${JSON.stringify(programAssets, null, '\t')};\nexport default pageCopy;\n`;
}
