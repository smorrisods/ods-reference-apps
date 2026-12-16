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
	expect(body.items.map((program) => program.id)).toEqual(ids);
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
	const image = page.getByRole('img', { name: 'Illustration of a green leaf growing in a community garden.' });
	await expect(
		list
			.getByRole('listitem')
			.filter({ has: page.getByRole('heading', { name: names[0], exact: true }) })
			.getByRole('img'),
	).toHaveCount(1);
	await expect(list.getByRole('img')).toHaveCount(1);
	await expect
		.poll(() => image.evaluate((element) => new URL(element.src).pathname))
		.toBe(`${base}media/community-garden.svg`);
	await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth === 160)).toBe(true);

	await page.getByLabel('Language').selectOption('fr');
	await expect(
		page.getByRole('img', { name: 'Illustration d’une feuille verte qui pousse dans un jardin communautaire.' }),
	).toBeVisible();
	await page.getByLabel('Langue').selectOption('en');

	const refreshResponse = waitForPrograms();
	await page.getByRole('button', { name: 'Refresh programs' }).click();
	await checkResponse(await refreshResponse);
	await expect(list.getByRole('listitem')).toHaveCount(3);
	for (const name of names) await expect(list.getByRole('heading', { name, exact: true })).toBeVisible();
});

test('diagnoses every API operation with localised and safe simulated responses', async ({ page }) => {
	await page.goto(base);
	await page.getByRole('button', { name: 'API diagnostics' }).click();

	const endpointHeadings = [
		'GET /programs',
		'GET /programs/{slug}',
		'GET /categories',
		'GET /locations',
		'GET /notices',
		'GET /donation-options',
		'POST /donations',
	];
	for (const heading of endpointHeadings) {
		const endpoint = page.getByRole('region', { name: heading, exact: true });
		await expect(endpoint).toContainText(heading.startsWith('POST ') ? 'HTTP 201' : 'HTTP 200');
		await expect(endpoint.getByRole('heading', { name: 'Request' })).toBeVisible();
		await expect(endpoint.getByRole('heading', { name: 'Response' })).toBeVisible();
	}

	const options = page.getByRole('region', { name: 'GET /donation-options', exact: true });
	await expect(options).toContainText('"amountPresets"');
	await expect(options).not.toContainText('amountPresetsCad');
	const donations = page.getByRole('region', { name: 'POST /donations', exact: true });
	await expect(donations).toContainText('"amount": 25');
	await expect(donations).not.toContainText('amountCad');

	const program = page.getByRole('region', { name: 'GET /programs/{slug}', exact: true });
	await program.getByRole('button', { name: 'Run 404 example' }).click();
	await expect(program).toContainText('HTTP 404');

	const categories = page.getByRole('region', { name: 'GET /categories', exact: true });
	await categories.getByRole('button', { name: 'Run 400 example' }).click();
	await expect(categories).toContainText('HTTP 400');

	await donations.getByRole('button', { name: 'Run decline example' }).click();
	await expect(donations).toContainText('HTTP 400');
	await expect(donations).toContainText('payment_declined');
	await expect(page.locator('body')).not.toContainText('4242 4242 4242 4242');
	await expect(page.locator('body')).not.toContainText('4000 0000 0000 0000');
	await expect(page.locator('body')).not.toContainText('Alex Example');

	await page.getByLabel('Response locale').selectOption('fr');
	await expect(page.getByRole('region', { name: 'GET /programs', exact: true })).toContainText('Programme exemple');
	await expect(page.getByRole('region', { name: 'GET /programs', exact: true })).toContainText('"X-Locale": "fr"');
});

test('filters by keyword, day and cost, retains filters across locale and refresh, and clears them', async ({
	page,
}) => {
	await page.goto(base);
	await expect(page.getByRole('heading', { name: names[0], exact: true })).toBeVisible();
	const waitForFiltered = (q, day, cost = '', locale = 'en') =>
		page.waitForResponse((response) => {
			const url = new URL(response.url());
			return (
				url.origin + url.pathname === programUrl &&
				(url.searchParams.get('q') ?? '') === q &&
				(url.searchParams.get('day') ?? '') === day &&
				(url.searchParams.get('cost') ?? '') === cost &&
				response.request().headers()['x-locale'] === locale
			);
		});
	const apply = async (q, day, cost = '') => {
		const response = waitForFiltered(q, day, cost);
		await page.getByRole('button', { name: 'Apply filters' }).click();
		expect((await response).fromServiceWorker()).toBe(true);
	};

	await page.getByLabel('Day').selectOption('wednesday');
	await apply('', 'wednesday');
	await expect(page.getByRole('heading', { name: names[1], exact: true })).toBeVisible();
	await expect(page.getByRole('list', { name: 'Available programs' }).getByRole('listitem')).toHaveCount(1);

	await page.getByLabel('Day').selectOption('');
	await page.getByLabel('Cost').selectOption('paid');
	await apply('', '', 'paid');
	await expect(page.getByText('No programs match these filters.')).toBeVisible();
	await page.getByLabel('Cost').selectOption('free');
	await apply('', '', 'free');
	await expect(page.getByRole('list', { name: 'Available programs' }).getByRole('listitem')).toHaveCount(3);

	await page.getByLabel('Cost').selectOption('');
	await page.getByLabel('Search programs').fill('3');
	await apply('3', '');
	await expect(page.getByRole('heading', { name: names[2], exact: true })).toBeVisible();
	await expect(page.getByRole('list', { name: 'Available programs' }).getByRole('listitem')).toHaveCount(1);

	await page.getByLabel('Search programs').fill('2 & 3');
	await apply('2 & 3', '');
	await expect(page.getByText('No programs match these filters.')).toBeVisible();

	await page.getByLabel('Search programs').fill('2');
	await page.getByLabel('Day').selectOption('thursday');
	await apply('2', 'thursday');
	await expect(page.getByText('No programs match these filters.')).toBeVisible();

	await page.getByLabel('Day').selectOption('wednesday');
	await page.getByLabel('Cost').selectOption('free');
	await apply('2', 'wednesday', 'free');
	await expect(page.getByRole('heading', { name: names[1], exact: true })).toBeVisible();
	const refresh = waitForFiltered('2', 'wednesday', 'free');
	await page.getByRole('button', { name: 'Refresh programs' }).click();
	expect((await refresh).fromServiceWorker()).toBe(true);

	const french = waitForFiltered('2', 'wednesday', 'free', 'fr');
	await page.getByLabel('Language').selectOption('fr');
	expect((await french).fromServiceWorker()).toBe(true);
	await expect(page.getByRole('heading', { name: 'Programme exemple 2', exact: true })).toBeVisible();
	await expect(page.getByLabel('Rechercher des programmes')).toHaveValue('2');
	await expect(page.getByLabel('Jour')).toHaveValue('wednesday');
	await expect(page.getByLabel('Jour').locator('option[value="wednesday"]')).toHaveText('Mercredi');
	await expect(page.getByLabel('Coût')).toHaveValue('free');
	await expect(page.getByLabel('Coût').locator('option[value="free"]')).toHaveText('Gratuit');

	await page.getByRole('button', { name: 'Diagnostics de l’API' }).click();
	const english = waitForFiltered('2', 'wednesday', 'free', 'en');
	await page.getByLabel('Response locale').selectOption('en');
	expect((await english).fromServiceWorker()).toBe(true);
	await page.getByRole('button', { name: 'Community programs' }).click();
	await expect(page.getByLabel('Search programs')).toHaveValue('2');
	await expect(page.getByLabel('Day')).toHaveValue('wednesday');
	await expect(page.getByLabel('Cost')).toHaveValue('free');
	await expect(page.getByRole('heading', { name: names[1], exact: true })).toBeVisible();

	const cleared = waitForFiltered('', '');
	await page.getByRole('button', { name: 'Clear filters' }).click();
	expect((await cleared).fromServiceWorker()).toBe(true);
	await expect(page.getByLabel('Search programs')).toHaveValue('');
	await expect(page.getByLabel('Day')).toHaveValue('');
	await expect(page.getByLabel('Cost')).toHaveValue('');
	await expect(page.getByRole('list', { name: 'Available programs' }).getByRole('listitem')).toHaveCount(3);
});

test('sorts immediately using applied filters and retains sort on clear and locale changes', async ({ page }) => {
	const waitForSort = (sort, cost = '', locale = 'en', q = '') =>
		page.waitForResponse((response) => {
			const url = new URL(response.url());
			return (
				url.origin + url.pathname === programUrl &&
				(url.searchParams.get('sort') ?? 'recommended') === sort &&
				(url.searchParams.get('cost') ?? '') === cost &&
				(url.searchParams.get('q') ?? '') === q &&
				response.request().headers()['x-locale'] === locale
			);
		});
	const headings = () => page.getByRole('list', { name: 'Available programs' }).getByRole('heading', { level: 2 });
	await page.goto(base);
	await expect(headings()).toHaveText(names);
	const popular = waitForSort('popular');
	await page.getByLabel('Sort by').selectOption('popular');
	expect((await popular).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText([...names].reverse());

	await page.getByLabel('Cost').selectOption('free');
	const filtered = waitForSort('popular', 'free');
	await page.getByRole('button', { name: 'Apply filters' }).click();
	expect((await filtered).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText([...names].reverse());
	const refresh = waitForSort('popular', 'free');
	await page.getByRole('button', { name: 'Refresh programs' }).click();
	expect((await refresh).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText([...names].reverse());

	const french = waitForSort('popular', 'free', 'fr');
	await page.getByLabel('Language').selectOption('fr');
	expect((await french).fromServiceWorker()).toBe(true);
	await expect(page.getByLabel('Trier par')).toHaveValue('popular');
	await expect(page.getByLabel('Trier par').locator('option[value="popular"]')).toHaveText('Populaires');
	await expect(
		page.getByRole('list', { name: 'Programmes disponibles' }).getByRole('heading', { level: 2 }),
	).toHaveText(['Programme exemple 3', 'Programme exemple 2', 'Programme exemple']);

	await page.getByRole('button', { name: 'Diagnostics de l’API' }).click();
	const english = waitForSort('popular', 'free');
	await page.getByLabel('Response locale').selectOption('en');
	expect((await english).fromServiceWorker()).toBe(true);
	await page.getByRole('button', { name: 'Community programs' }).click();
	await expect(page.getByLabel('Sort by')).toHaveValue('popular');
	await expect(page.getByLabel('Cost')).toHaveValue('free');
	await expect(headings()).toHaveText([...names].reverse());

	await page.getByLabel('Search programs').fill('2');
	const recommended = waitForSort('recommended', 'free');
	await page.getByLabel('Sort by').selectOption('recommended');
	expect((await recommended).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText(names);
	await expect(page.getByLabel('Search programs')).toHaveValue('2');
	const popularAgain = waitForSort('popular', 'free');
	await page.getByLabel('Sort by').selectOption('popular');
	expect((await popularAgain).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText([...names].reverse());

	const applied = waitForSort('popular', 'free', 'en', '2');
	await page.getByRole('button', { name: 'Apply filters' }).click();
	expect((await applied).fromServiceWorker()).toBe(true);
	await expect(headings()).toHaveText([names[1]]);

	const cleared = waitForSort('popular');
	await page.getByRole('button', { name: 'Clear filters' }).click();
	expect((await cleared).fromServiceWorker()).toBe(true);
	await expect(page.getByLabel('Sort by')).toHaveValue('popular');
	await expect(page.getByLabel('Cost')).toHaveValue('');
	await expect(page.getByLabel('Search programs')).toHaveValue('');
	await expect(headings()).toHaveText([...names].reverse());
});

test('translations and the API locale stay in sync in both directions', async ({ page }) => {
	const translationRequests = [];
	page.on('request', (request) => {
		if (/\/i18n\/(?:en|fr)\.json(?:\?|$)/.test(request.url())) translationRequests.push(request.url());
	});
	const waitForLocale = (locale) =>
		page.waitForResponse(
			(response) =>
				response.url() === programUrl &&
				response.request().headers()['x-locale'] === locale &&
				response.request().method() === 'GET',
		);
	await page.goto(base);
	await expect(page.getByRole('heading', { name: 'Community programs' })).toBeVisible();
	const french = waitForLocale('fr');
	await page.getByLabel('Language').selectOption('fr');
	expect((await french).fromServiceWorker()).toBe(true);
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(page.getByRole('heading', { name: 'Programmes communautaires' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Programme exemple', exact: true })).toBeVisible();
	await expect(
		page.getByRole('img', { name: 'Illustration d’une feuille verte qui pousse dans un jardin communautaire.' }),
	).toBeVisible();
	await page.getByRole('button', { name: 'Diagnostics de l’API' }).click();
	await expect(page.getByLabel('Response locale')).toHaveValue('fr');
	const english = waitForLocale('en');
	await page.getByLabel('Response locale').selectOption('en');
	expect((await english).fromServiceWorker()).toBe(true);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByLabel('Language')).toHaveValue('en');
	await expect(page.getByRole('button', { name: 'Community programs' })).toBeVisible();
	await expect(page.getByRole('region', { name: 'GET /programs', exact: true })).toContainText('"X-Locale": "en"');
	expect(translationRequests).toEqual([]);
});

test('Next.js static shell hydrates without errors before showing English copy', async ({ page, request }) => {
	test.skip(target.name !== 'nextjs', 'Next.js static export');
	const response = await request.get(base);
	expect(response.status()).toBe(200);
	const html = await response.text();
	expect(html).toMatch(/<html[^>]+lang="en"/);
	expect(html).toContain('Starting the mock API...');
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	await page.goto(base);
	await expect(page.getByRole('heading', { name: 'Community programs' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Sample program', exact: true })).toBeVisible();
	expect(errors).toEqual([]);
});
