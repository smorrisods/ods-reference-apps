import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import { validateContractChoices } from './contract-choices.mjs';

const schema = JSON.parse(readFileSync(new URL('./schema.json', import.meta.url), 'utf8'));
const validateSchema = new Ajv({ allErrors: true }).compile(schema);
const weekdaysByDateIndex = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function isValidScheduleDate(value) {
	const parsed = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateContent(content) {
	if (!validateSchema(content)) {
		return validateSchema.errors.map(({ instancePath, message, params }) => {
			const path = instancePath || '/';
			return `${path}: ${message}${params.missingProperty ? `: ${params.missingProperty}` : ''}`;
		});
	}

	const errors = validateContractChoices(content);
	const ids = {};
	for (const collection of ['programs', 'categories', 'locations', 'assets', 'notices']) {
		ids[collection] = new Set();
		for (const [index, item] of content[collection].entries()) {
			if (ids[collection].has(item.id)) errors.push(`/${collection}/${index}/id: duplicate identifier`);
			ids[collection].add(item.id);
		}
	}

	const slugs = new Map();
	const filterValues = Object.fromEntries(
		Object.entries(content.filters).map(([name, choices]) => [name, new Set(choices.map(({ value }) => value))]),
	);
	for (const [index, program] of content.programs.entries()) {
		if (!ids.categories.has(program.categoryId)) errors.push(`/programs/${index}/categoryId: unknown category`);
		if (!ids.locations.has(program.locationId)) errors.push(`/programs/${index}/locationId: unknown location`);
		for (const assetId of program.imageAssetIds ?? []) {
			if (!ids.assets.has(assetId)) errors.push(`/programs/${index}/imageAssetIds: unknown asset ${assetId}`);
		}
		for (const audience of program.audience) {
			if (!filterValues.audiences.has(audience)) {
				errors.push(`/programs/${index}/audience: unknown audience ${audience}`);
			}
			if (new Set(program.audience).size !== program.audience.length) {
				errors.push(`/programs/${index}/audience: duplicate audience reference`);
			}
		}
		for (const [scheduleIndex, schedule] of program.schedules.entries()) {
			if (schedule.type === 'weekly') {
				for (const day of schedule.days) {
					if (!filterValues.days.has(day)) {
						errors.push(`/programs/${index}/schedules/${scheduleIndex}/days: unknown day ${day}`);
					}
				}
				if (!isValidScheduleDate(schedule.startDate)) {
					errors.push(`/programs/${index}/schedules/${scheduleIndex}/startDate: invalid calendar date`);
				}
				if (!isValidScheduleDate(schedule.endDate)) {
					errors.push(`/programs/${index}/schedules/${scheduleIndex}/endDate: invalid calendar date`);
				} else if (schedule.startDate > schedule.endDate) {
					errors.push(`/programs/${index}/schedules/${scheduleIndex}/endDate: must not be before startDate`);
				}
			} else if (!isValidScheduleDate(schedule.date)) {
				errors.push(`/programs/${index}/schedules/${scheduleIndex}/date: invalid calendar date`);
			} else {
				const weekday = weekdaysByDateIndex[new Date(`${schedule.date}T00:00:00.000Z`).getUTCDay()];
				if (!filterValues.days.has(weekday)) {
					errors.push(`/programs/${index}/schedules/${scheduleIndex}/date: weekday ${weekday} is not configured`);
				}
			}
		}
		if (!filterValues.availability.has(program.availability)) {
			errors.push(`/programs/${index}/availability: unknown availability ${program.availability}`);
		}
		for (const locale of ['en', 'fr']) {
			const slug = program.slugs[locale];
			if (slugs.has(slug) && slugs.get(slug) !== index) {
				errors.push(`/programs/${index}/slugs/${locale}: slug belongs to another program`);
			} else {
				slugs.set(slug, index);
			}
		}
	}

	const assetPaths = new Set();
	for (const [index, asset] of content.assets.entries()) {
		if (assetPaths.has(asset.src)) errors.push(`/assets/${index}/src: duplicate asset path`);
		assetPaths.add(asset.src);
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
	for (const collection of ['audiences', 'days', 'costs', 'availability']) {
		const values = new Set();
		for (const [index, choice] of content.filters[collection].entries()) {
			if (values.has(choice.value)) errors.push(`/filters/${collection}/${index}/value: duplicate choice`);
			values.add(choice.value);
		}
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
