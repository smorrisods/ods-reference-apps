import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const startMockWorker = vi.hoisted(() => vi.fn());
vi.mock('@ods-reference/mock-api/browser', () => ({ startMockWorker }));

beforeEach(() => {
	vi.resetModules();
	startMockWorker.mockReset();
});

afterEach(() => vi.unstubAllEnvs());

it.each([
	['', '/mockServiceWorker.js'],
	['/examples/nextjs', '/examples/nextjs/mockServiceWorker.js'],
])('registers the worker under base path %s', async (basePath, url) => {
	vi.stubEnv('NEXT_PUBLIC_ODS_BASE_PATH', basePath);
	startMockWorker.mockResolvedValue(undefined);
	const { registerMockWorker } = await import('./browser');
	await registerMockWorker();
	expect(startMockWorker).toHaveBeenCalledWith(expect.objectContaining({ serviceWorker: { url } }));
});

it('starts the worker only once for concurrent registrations', async () => {
	startMockWorker.mockResolvedValue(undefined);
	const { registerMockWorker } = await import('./browser');

	await Promise.all([registerMockWorker(), registerMockWorker()]);
	expect(startMockWorker).toHaveBeenCalledTimes(1);
});

it('allows a retry after the worker fails to start', async () => {
	startMockWorker.mockRejectedValueOnce(new Error('worker failed')).mockResolvedValueOnce(undefined);
	const { registerMockWorker } = await import('./browser');

	await expect(registerMockWorker()).rejects.toThrow('worker failed');
	await expect(registerMockWorker()).resolves.toBeUndefined();
	expect(startMockWorker).toHaveBeenCalledTimes(2);
});

it('bypasses only same-origin Next.js HMR and common assets, warning for other unhandled traffic', async () => {
	startMockWorker.mockResolvedValue(undefined);
	const { registerMockWorker } = await import('./browser');
	await registerMockWorker();

	const handle = startMockWorker.mock.calls[0][0].onUnhandledFrame;
	const warn = vi.fn();
	const defaults = { warn, error: vi.fn() };
	const websocket = (url: string) => ({ protocol: 'ws', data: { connection: { client: { url: new URL(url) } } } });

	handle({ frame: websocket(`ws://${window.location.host}/_next/hmr?id=123`), defaults });
	handle({ frame: { protocol: 'http', data: { request: new Request('http://localhost:3000/file.css') } }, defaults });
	expect(warn).not.toHaveBeenCalled();

	handle({ frame: websocket('ws://other.example/_next/hmr'), defaults });
	handle({ frame: websocket(`ws://${window.location.host}/other`), defaults });
	handle({
		frame: { protocol: 'http', data: { request: new Request('http://localhost:3000/missing-api') } },
		defaults,
	});
	expect(warn).toHaveBeenCalledTimes(3);
});
