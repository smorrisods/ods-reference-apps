import { validateContent } from './validate.mjs';

export function createPageCopyModule(content) {
	const errors = validateContent(content);
	if (errors.length > 0) {
		throw new Error(`Refusing to build app with invalid shared content:\n${errors.join('\n')}`);
	}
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
