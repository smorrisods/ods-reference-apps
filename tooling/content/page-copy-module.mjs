import { validateContent } from './validate.mjs';

export function createPageCopyModule(content) {
	const errors = validateContent(content);
	if (errors.length > 0) {
		throw new Error(`Refusing to build app with invalid shared content:\n${errors.join('\n')}`);
	}
	return `const pageCopy = ${JSON.stringify(content.pageCopy, null, '\t')} as const;\nexport default pageCopy;\n`;
}
