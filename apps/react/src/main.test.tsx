import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	registerMockWorker: vi.fn(),
	render: vi.fn(),
}));

vi.mock('./mocks/browser', () => ({ registerMockWorker: mocks.registerMockWorker }));
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: mocks.render }) }));
vi.mock('./App', () => ({ default: () => null }));

beforeEach(() => {
	vi.resetModules();
	vi.clearAllMocks();
	mocks.registerMockWorker.mockResolvedValue(undefined);
	document.body.innerHTML = '<div id="root"></div>';
	vi.stubEnv('DEV', false);
	vi.stubEnv('MODE', 'production');
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	document.body.innerHTML = '';
});

describe('application startup', () => {
	it('does not start the mock worker in a normal production build', async () => {
		await import('./main');
		expect(mocks.registerMockWorker).not.toHaveBeenCalled();
		expect(mocks.render).toHaveBeenCalledOnce();
	});

	it.each([
		['development', true, 'development'],
		['demo', false, 'demo'],
	])('starts the mock worker before rendering in %s mode', async (_label, dev, mode) => {
		vi.stubEnv('DEV', dev);
		vi.stubEnv('MODE', mode);
		let resolveWorker: () => void = () => {
			throw new Error('The worker has not started.');
		};
		mocks.registerMockWorker.mockImplementationOnce(() => new Promise<void>((resolve) => (resolveWorker = resolve)));
		await import('./main');
		expect(mocks.registerMockWorker).toHaveBeenCalledOnce();
		expect(mocks.render).not.toHaveBeenCalled();
		resolveWorker();
		await vi.waitFor(() => expect(mocks.render).toHaveBeenCalledOnce());
	});

	it('shows an error when the mock worker fails to start', async () => {
		vi.stubEnv('MODE', 'demo');
		const error = new Error('Worker failed');
		mocks.registerMockWorker.mockRejectedValueOnce(error);
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		await import('./main');
		await vi.waitFor(() =>
			expect(document.querySelector('[role="alert"]')?.textContent).toBe('Unable to start the application.'),
		);
		expect(log).toHaveBeenCalledWith('Unable to start the application.', error);
		expect(mocks.render).not.toHaveBeenCalled();
	});
});
