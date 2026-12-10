import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMockServer } from '../dist/testing.js';
import { loadContent } from '../../../tooling/content/load-content.mjs';
import { validateContent } from '../../../tooling/content/validate.mjs';

test('default handlers project the actual assembled content in both locales', async () => {
	const { content } = await loadContent();
	assert.deepEqual(validateContent(content), []);
	const server = createMockServer();
	server.listen({ onUnhandledRequest: 'error' });
	try {
		for (const locale of ['en', 'fr']) {
			const headers = { 'X-Locale': locale };
			const response = await fetch(`http://localhost/programs?pageSize=${Math.max(1, content.programs.length)}`, {
				headers,
			});
			assert.equal(response.status, 200);
			const result = await response.json();
			assert.equal(result.total, content.programs.length);
			assert.deepEqual(result.items.map(({ id }) => id).sort(), content.programs.map(({ id }) => id).sort());
			for (const actual of result.items) {
				const source = content.programs.find(({ id }) => id === actual.id);
				const { imageAssetIds: _images, ...program } = source;
				assert.deepEqual(actual, {
					...program,
					name: program.name[locale],
					summary: program.summary[locale],
					schedules: program.schedules.map((schedule) => ({ ...schedule, description: schedule.description[locale] })),
					details: program.details.map(({ heading, content }) => ({
						heading: heading[locale],
						content: content[locale],
					})),
					featured: program.id === content.home.featuredProgramId,
				});
			}
			assert.deepEqual(
				result.facets.audiences,
				content.filters.audiences.map(({ value, label }) => ({
					value,
					label: label[locale],
					count: content.programs.filter(({ audience }) => audience.includes(value)).length,
				})),
			);
			const categories = await fetch('http://localhost/categories', { headers });
			const orderedCategoryIds = [
				...content.home.categoryIds,
				...content.categories.filter(({ id }) => !content.home.categoryIds.includes(id)).map(({ id }) => id),
			];
			assert.deepEqual(await categories.json(), {
				items: orderedCategoryIds.map((id) => {
					const category = content.categories.find((category) => category.id === id);
					return { id, name: category.name[locale], showOnHome: content.home.categoryIds.includes(id) };
				}),
			});
			const locations = await fetch('http://localhost/locations', { headers });
			assert.deepEqual(await locations.json(), {
				items: content.locations.map(({ id, name, address, accessibility }) => ({
					id,
					name: name[locale],
					address: address[locale],
					accessibility: accessibility[locale],
				})),
			});
			const notices = await fetch('http://localhost/notices', { headers });
			assert.deepEqual(await notices.json(), {
				items: content.notices
					.filter(({ active }) => active)
					.map(({ id, severity, title, content }) => ({
						id,
						severity,
						title: title[locale],
						content: content[locale],
					})),
			});
			const options = await fetch('http://localhost/donation-options', { headers });
			assert.deepEqual(await options.json(), {
				amountPresets: content.donationOptions.amountPresets,
				...Object.fromEntries(
					['frequencies', 'spendingPreferences', 'howHeard'].map((key) => [
						key,
						content.donationOptions[key].map(({ value, label }) => ({ value, label: label[locale] })),
					]),
				),
			});
		}
	} finally {
		server.close();
	}
});
