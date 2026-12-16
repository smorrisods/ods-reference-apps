import { expect, test } from '@playwright/test';
import { loadContent } from '../content/load-content.mjs';

test('browses the contract and executes localised mock requests in Swagger UI', async ({ page }) => {
	const { content } = await loadContent();
	const category = content.categories.find(({ id }) => id === content.home.categoryIds[0]) ?? content.categories[0];
	await page.goto('/');
	await expect(page.getByRole('status')).toContainText('Mock API ready');
	await expect(page.locator('.opblock')).toHaveCount(7);
	const operation = page.locator('#operations-default-listCategories');
	await operation.locator('.opblock-summary').click();
	await operation.getByRole('button', { name: 'Try it out' }).click();
	await operation.locator('.parameters select').selectOption('fr');
	await operation.getByRole('button', { name: 'Execute' }).click();
	await expect(operation.locator('.responses-inner')).toContainText('200');
	await expect(operation.locator('.responses-inner')).toContainText(category.name.fr);
});

test('uses all seven shared handlers and never sends unhandled requests to a real API', async ({ page, request }) => {
	const { content } = await loadContent();
	await page.goto('/');
	await expect(page.getByRole('status')).toContainText('Mock API ready');
	const results = await page.evaluate(
		async ({ slug, spendingPreference }) => {
			const paths = [
				'/programs',
				`/programs/${encodeURIComponent(slug)}`,
				'/categories',
				'/locations',
				'/notices',
				'/donation-options',
			];
			const gets = await Promise.all(paths.map((path) => fetch(`/api${path}`).then((response) => response.status)));
			const donation = await fetch('/api/donations', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					amount: 25,
					frequency: 'one-time',
					spendingPreference,
					contact: { firstName: 'Example', email: 'example@example.test' },
					payment: {
						nameOnCard: 'Example Person',
						cardNumber: '4242 4242 4242 4242',
						expiryMonth: 12,
						expiryYear: 2099,
						securityCode: '123',
					},
				}),
			});
			return { gets, donation: donation.status };
		},
		{ slug: content.programs[0].slugs.en, spendingPreference: content.donationOptions.spendingPreferences[0].value },
	);
	expect(results).toEqual({ gets: [200, 200, 200, 200, 200, 200], donation: 201 });
	const fallback = await request.post('/api/donations', { data: { example: true } });
	expect(fallback.status()).toBe(503);
});

test('submits the fictional donation example through Swagger without logging payment details', async ({ page }) => {
	const { content } = await loadContent();
	const logs = [];
	page.on('console', (message) => logs.push(message.text()));
	await page.goto('/');
	await expect(page.getByRole('status')).toContainText('Mock API ready');
	const operation = page.locator('#operations-default-createDonation');
	await operation.locator('.opblock-summary').click();
	await operation.getByRole('button', { name: 'Try it out' }).click();
	const body = operation.locator('textarea');
	const donation = JSON.parse(await body.inputValue());
	donation.spendingPreference = content.donationOptions.spendingPreferences[0].value;
	await body.fill(JSON.stringify(donation));
	await operation.getByRole('button', { name: 'Execute' }).click();
	await expect(operation.locator('.live-responses-table tbody .response-col_status')).toHaveText('201');
	await expect(operation.locator('.live-responses-table')).toContainText('confirmationNumber');
	expect(logs.join('\n')).not.toContain('4242 4242 4242 4242');
	expect(logs.join('\n')).not.toContain('securityCode');
});

test('does not open the explorer when the browser blocks service workers', async ({ browser }) => {
	const context = await browser.newContext({ serviceWorkers: 'block' });
	try {
		const page = await context.newPage();
		await page.goto('http://127.0.0.1:4184/');
		await expect(page.getByRole('alert')).toContainText('Explorer could not start');
		await expect(page.locator('.opblock')).toHaveCount(0);
	} finally {
		await context.close();
	}
});
