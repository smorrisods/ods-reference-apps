import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const contract = parse(readFileSync(new URL('../../services/api/openapi.yaml', import.meta.url), 'utf8'));

function enumValues(schema, name) {
	const values = schema?.enum;
	if (!Array.isArray(values) || !values.length || values.some((value) => typeof value !== 'string')) {
		throw new Error(`OpenAPI ${name} must define a non-empty string enum.`);
	}
	return values;
}

export const contractChoices = {
	days: enumValues(contract.components?.schemas?.Day, 'Day'),
	costs: enumValues(
		contract.paths?.['/programs']?.get?.parameters?.find(({ name }) => name === 'cost')?.schema,
		'cost',
	),
	availability: enumValues(contract.components?.schemas?.Availability, 'Availability'),
};

export function validateContractChoices(content) {
	const errors = [];
	for (const [name, allowed] of Object.entries(contractChoices)) {
		const actual = new Set(content.filters[name].map(({ value }) => value));
		for (const value of actual) {
			if (!allowed.includes(value)) errors.push(`/filters/${name}: ${value} is not defined by OpenAPI.`);
		}
		for (const value of allowed) {
			if (!actual.has(value)) errors.push(`/filters/${name}: missing OpenAPI value ${value}.`);
		}
	}
	return errors;
}
