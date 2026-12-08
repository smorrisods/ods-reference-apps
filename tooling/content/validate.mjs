import { readFileSync } from 'node:fs';
import Ajv from 'ajv';

const schema = JSON.parse(readFileSync(new URL('./schema.json', import.meta.url), 'utf8'));
const validateSchema = new Ajv({ allErrors: true }).compile(schema);

export function validateContent(content) {
	if (!validateSchema(content)) {
		return validateSchema.errors.map(({ instancePath, message, params }) => {
			const path = instancePath || '/';
			return `${path}: ${message}${params.missingProperty ? `: ${params.missingProperty}` : ''}`;
		});
	}

	const errors = [];
	const ids = {};
	for (const collection of ['programs', 'categories', 'locations', 'notices']) {
		ids[collection] = new Set();
		for (const [index, item] of content[collection].entries()) {
			if (ids[collection].has(item.id)) errors.push(`/${collection}/${index}/id: duplicate identifier`);
			ids[collection].add(item.id);
		}
	}

	const slugs = new Map();
	for (const [index, program] of content.programs.entries()) {
		if (!ids.categories.has(program.categoryId)) errors.push(`/programs/${index}/categoryId: unknown category`);
		if (!ids.locations.has(program.locationId)) errors.push(`/programs/${index}/locationId: unknown location`);
		for (const locale of ['en', 'fr']) {
			const slug = program.slugs[locale];
			if (slugs.has(slug) && slugs.get(slug) !== index) {
				errors.push(`/programs/${index}/slugs/${locale}: slug belongs to another program`);
			} else {
				slugs.set(slug, index);
			}
		}
	}

	if (content.home.featuredProgramId !== null && !ids.programs.has(content.home.featuredProgramId)) {
		errors.push('/home/featuredProgramId: unknown program');
	}
	for (const [index, id] of content.home.categoryIds.entries()) {
		if (!ids.categories.has(id)) errors.push(`/home/categoryIds/${index}: unknown category`);
	}
	if (content.notices.filter(({ active, severity }) => active && severity === 'critical').length > 1) {
		errors.push('/notices: at most one active critical notice is allowed');
	}
	for (const collection of ['frequencies', 'spendingPreferences', 'howHeard']) {
		const values = new Set();
		for (const [index, choice] of content.donationOptions[collection].entries()) {
			if (values.has(choice.value)) errors.push(`/donationOptions/${collection}/${index}/value: duplicate choice`);
			values.add(choice.value);
		}
	}
	return errors;
}
