import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startMocks } from './setup';

const startMockWorker = vi.hoisted(() => vi.fn());
vi.mock('@ods-reference/mock-api/browser', () => ({ startMockWorker }));

let originalBase: string | null;
let hadBase: boolean;
beforeEach(() => {
	const base = document.querySelector('base');
	hadBase = !!base;
	originalBase = base?.getAttribute('href') ?? null;
});

afterEach(() => {
	const base = document.querySelector('base');
	if (!hadBase) base?.remove();
	else if (originalBase === null) base?.removeAttribute('href');
	else base?.setAttribute('href', originalBase);
	vi.resetAllMocks();
});

it.each([
	['/', '/mockServiceWorker.js'],
	['/examples/angular/', '/examples/angular/mockServiceWorker.js'],
])('starts the worker at the document base %s', async (base, url) => {
	const baseElement = document.querySelector('base') ?? document.head.appendChild(document.createElement('base'));
	baseElement.setAttribute('href', base);
	startMockWorker.mockResolvedValue(undefined);
	await startMocks();
	expect(startMockWorker).toHaveBeenCalledWith({ serviceWorker: { url } });
});

it('propagates worker startup failure', async () => {
	startMockWorker.mockRejectedValueOnce(new Error('Worker failed'));
	await expect(startMocks()).rejects.toThrow('Worker failed');
});
