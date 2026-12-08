import { validateContent } from '../../../tooling/content/validate.mjs';

export function createContentModule(content) {
	const errors = validateContent(content);
	if (errors.length > 0) {
		throw new Error(`Refusing to build mock API with invalid shared content:\n${errors.join('\n')}`);
	}
	return `import type { ContentData } from '../content-types.js';\nconst content: ContentData = ${JSON.stringify(content, null, '\t')};\nexport default content;\n`;
}
