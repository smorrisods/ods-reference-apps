import { expect, test } from '@playwright/test';
import { getBase, getTarget } from '../../targets.mjs';

test('community programs page', async ({ page }) => {
	const target = getTarget('angular');
	const base = getBase(target.name, process.env.ODS_E2E_PROFILE);
	const programUrl = `http://127.0.0.1:${target.port}${base}programs`;
	const programsResponse = page.waitForResponse(
		(response) => response.url() === programUrl && response.request().method() === 'GET',
	);
	await page.goto(base);
	const response = await programsResponse;
	expect(response.status()).toBe(200);
	expect(response.fromServiceWorker()).toBe(true);
	const programs = (await response.json()).items;
	expect(programs.length).toBeGreaterThan(0);
	const image = page.getByRole('img', { name: 'Illustration of a green leaf growing in a community garden.' });
	const list = page.getByRole('list').filter({ has: image });
	await expect(list).toBeVisible();
	const items = list.getByRole('listitem');
	await expect(items).toHaveCount(programs.length);
	for (const item of await items.all()) await expect(item.getByRole('heading')).toBeVisible();
	await expect(image).toBeVisible();
	await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
	await page.evaluate(() => document.fonts.ready);
	await expect(page).toHaveScreenshot('community-programs.png', { fullPage: true });
});
