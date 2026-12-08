import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';

const configPath = new URL('../../content/admin/config.yml', import.meta.url);

export async function validateEditorConfig() {
	const errors = [];
	let config;
	try {
		config = parse(await readFile(configPath, 'utf8'), { uniqueKeys: true });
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

	const contentFile = config?.collections
		?.flatMap((collection) => collection.files ?? [])
		.find(({ file }) => file === 'content/data.json');
	if (contentFile?.format !== 'json') {
		errors.push('content/admin/config.yml: the shared content file must be editable as JSON.');
	}
	const fieldNames = new Set((contentFile?.fields ?? []).map(({ name }) => name));
	for (const name of [
		'pageCopy',
		'assets',
		'home',
		'filters',
		'categories',
		'locations',
		'programs',
		'notices',
		'donationOptions',
	]) {
		if (!fieldNames.has(name)) errors.push(`content/admin/config.yml: missing editor field ${name}.`);
	}
	const assetField = contentFile?.fields?.find(({ name }) => name === 'assets');
	if (assetField?.widget !== 'hidden') {
		errors.push('content/admin/config.yml: the synced asset registry must be hidden in the editor.');
	}

	const programsField = contentFile?.fields?.find(({ name }) => name === 'programs');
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
	return errors;
}
