import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { contentSections } from './load-content.mjs';
import { contractChoices } from './contract-choices.mjs';

const configPath = new URL('../../content/admin/config.yml', import.meta.url);

export async function validateEditorConfig(path = configPath) {
	const errors = [];
	let config;
	try {
		config = parse(await readFile(path, 'utf8'), { uniqueKeys: true });
	} catch (error) {
		return [`content/admin/config.yml: ${error.message}`];
	}

	if (config?.backend?.name !== 'github' || config.backend.repo !== 'smorrisods/ods-reference-apps') {
		errors.push('content/admin/config.yml: local editor must use the repository GitHub backend.');
	}
	if (config?.media_folder !== '/content/assets' || config.public_folder !== '/media') {
		errors.push('content/admin/config.yml: media paths must map content/assets/ to /media/.');
	}
	const mediaConfig = config?.media_libraries?.default?.config;
	if (mediaConfig?.metadata !== true || mediaConfig.max_file_size !== 1048576) {
		errors.push('content/admin/config.yml: media metadata and the 1 MiB upload limit must be configured.');
	}
	const metadataFields = new Set((mediaConfig?.fields ?? []).map(({ name }) => name));
	for (const name of ['assetId', 'altEn', 'altFr', 'source', 'rights']) {
		if (!metadataFields.has(name)) errors.push(`content/admin/config.yml: missing asset metadata field ${name}.`);
	}

	const files = config?.collections?.flatMap((collection) => collection.files ?? []) ?? [];
	const expected = Object.entries(contentSections).filter(([, key]) => key !== 'assets');
	if (files.length !== expected.length || files.some(({ file }) => file === 'content/assets.json')) {
		errors.push('content/admin/config.yml: editor views must exclude the asset registry and use one file per section.');
	}
	for (const [file, key] of expected) {
		const matches = files.filter((entry) => entry.file === `content/${file}`);
		if (
			matches.length !== 1 ||
			matches[0].format !== 'json' ||
			matches[0].fields?.length !== 1 ||
			matches[0].fields[0].name !== key
		) {
			errors.push(`content/admin/config.yml: ${file} must have exactly one JSON editor view for ${key}.`);
		}
	}
	const pageCopy = files.find(({ file }) => file === 'content/page-copy.json')?.fields?.[0];
	if (pageCopy?.fields?.some(({ name }) => name === 'apiDiagnostics')) {
		errors.push('content/admin/config.yml: API diagnostics must not appear in the page-copy view.');
	}
	const diagnostics = files.find(({ file }) => file === 'content/temporary-api-diagnostics.json');
	if (!/temporary/i.test(diagnostics?.label ?? '')) {
		errors.push('content/admin/config.yml: the API diagnostics view must be labelled temporary.');
	}

	const programsField = files.find(({ file }) => file === 'content/programs.json')?.fields?.[0];
	const audience = programsField?.fields?.find(({ name }) => name === 'audience');
	if (
		audience?.widget !== 'relation' ||
		audience.collection !== 'shared-content' ||
		audience.file !== 'filters' ||
		audience.multiple !== true ||
		audience.value_field !== 'filters.audiences.*.value'
	) {
		errors.push('content/admin/config.yml: program audiences must select stable IDs from the filters file.');
	}
	const filters = files.find(({ file }) => file === 'content/filters.json')?.fields?.[0]?.fields ?? [];
	for (const name of ['audiences', ...Object.keys(contractChoices)]) {
		const field = filters.find((field) => field.name === name);
		const id = field?.fields?.find(({ name }) => name === 'value');
		if (
			id?.readonly !== true ||
			field?.allow_add !== false ||
			field?.allow_remove !== false ||
			field?.allow_duplicate !== false
		) {
			errors.push(`content/admin/config.yml: ${name} IDs and list membership must be protected.`);
		}
		if (name !== 'audiences' && JSON.stringify(id?.options) !== JSON.stringify(contractChoices[name])) {
			errors.push(`content/admin/config.yml: ${name} options must match OpenAPI.`);
		}
	}
	if (programsField?.fields?.find(({ name }) => name === 'imageAssetIds')?.widget !== 'list') {
		errors.push('content/admin/config.yml: program image asset IDs must be editable as a list.');
	}
	const schedulesField = programsField?.fields?.find(({ name }) => name === 'schedules');
	if (schedulesField?.widget !== 'list' || schedulesField.typeKey !== 'type') {
		errors.push('content/admin/config.yml: schedules must be a variable-type list keyed by type.');
	}
	const scheduleTypes = new Map((schedulesField?.types ?? []).map((type) => [type.name, type]));
	for (const typeName of ['single-day', 'weekly']) {
		if (!scheduleTypes.has(typeName)) {
			errors.push(`content/admin/config.yml: missing ${typeName} schedule editor type.`);
		}
	}

	for (const [typeName, type] of scheduleTypes) {
		const fields = new Map((type.fields ?? []).map((field) => [field.name, field]));
		const dateFields = typeName === 'single-day' ? ['date'] : ['startDate', 'endDate'];
		for (const name of dateFields) {
			if (fields.get(name)?.widget !== 'datetime' || fields.get(name)?.type !== 'date') {
				errors.push(`content/admin/config.yml: ${typeName} schedule ${name} must use a date picker.`);
			}
		}
		for (const name of ['startTime', 'endTime']) {
			const field = fields.get(name);
			if (field?.widget !== 'datetime' || field.type !== 'time' || field.format !== 'HH:mm') {
				errors.push(`content/admin/config.yml: ${typeName} schedule ${name} must use an HH:mm time picker.`);
			}
		}
		if (fields.get('endTime')?.required !== false) {
			errors.push(`content/admin/config.yml: ${typeName} schedule end time must be optional.`);
		}
		const timeZone = fields.get('timeZone');
		if (timeZone?.widget !== 'hidden' || timeZone.default !== 'America/Toronto') {
			errors.push(`content/admin/config.yml: ${typeName} schedules must use America/Toronto.`);
		}
	}

	const weeklyDays = scheduleTypes.get('weekly')?.fields?.find(({ name }) => name === 'days');
	if (weeklyDays?.widget !== 'select' || weeklyDays.multiple !== true) {
		errors.push('content/admin/config.yml: weekly schedule days must use a multi-select field.');
	}
	if (
		JSON.stringify(weeklyDays?.options) !== JSON.stringify(contractChoices.days) ||
		JSON.stringify(programsField?.fields?.find(({ name }) => name === 'availability')?.options) !==
			JSON.stringify(contractChoices.availability)
	) {
		errors.push('content/admin/config.yml: program schedule and availability options must match OpenAPI.');
	}
	return errors;
}
