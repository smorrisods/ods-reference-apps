import { expect, test } from '@playwright/test';
import { getBase, getTarget } from '../targets.mjs';

const target = getTarget(process.env.ODS_E2E_APP);
const base = getBase(target.name, process.env.ODS_E2E_PROFILE);
const programUrl = `http://127.0.0.1:${target.port}${base}programs`;
const ids = ['sample-program', 'sample-program-2', 'sample-program-3'];
const names = ['Sample program', 'Sample program 2', 'Sample program 3'];

async function checkResponse(response) {
	expect(response.status()).toBe(200);
	expect(response.fromServiceWorker()).toBe(true);
	const body = await response.json();
	expect(body.programs.map((program) => program.id)).toEqual(ids);
}

test('loads and refreshes programs through the browser mock worker', async ({ page, request }) => {
	const directResponse = await request.get(programUrl);
	expect(directResponse.ok() && directResponse.headers()['content-type']?.includes('application/json')).toBeFalsy();

	const waitForPrograms = () =>
		page.waitForResponse((response) => response.url() === programUrl && response.request().method() === 'GET');
	const firstResponse = waitForPrograms();
	await page.goto(base);
	await checkResponse(await firstResponse);

	const registration = await page.evaluate(async () => {
		const worker = await navigator.serviceWorker.ready;
		return { scope: worker.scope, script: worker.active?.scriptURL };
	});
	expect(registration.scope).toBe(`http://127.0.0.1:${target.port}${base}`);
	expect(registration.script).toBe(`http://127.0.0.1:${target.port}${base}mockServiceWorker.js`);

	const list = page.getByRole('list', { name: 'Available programs' });
	await expect(list.getByRole('listitem')).toHaveCount(3);
	for (const name of names) await expect(list.getByRole('heading', { name, exact: true })).toBeVisible();

	const refreshResponse = waitForPrograms();
	await page.getByRole('button', { name: 'Refresh programs' }).click();
	await checkResponse(await refreshResponse);
	await expect(list.getByRole('listitem')).toHaveCount(3);
	for (const name of names) await expect(list.getByRole('heading', { name, exact: true })).toBeVisible();
});
