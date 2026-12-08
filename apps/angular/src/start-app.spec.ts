import { expect, it, vi } from 'vitest';
import { startApp } from './start-app';

it('waits for the worker before bootstrapping', async () => {
	let resolveWorker: () => void = () => {
		throw new Error('The worker has not started.');
	};
	const bootstrap = vi.fn().mockResolvedValue(undefined);
	const started = startApp(() => new Promise<void>((resolve) => (resolveWorker = resolve)), bootstrap);
	expect(bootstrap).not.toHaveBeenCalled();
	resolveWorker();
	await started;
	expect(bootstrap).toHaveBeenCalledOnce();
});

it('does not bootstrap if the worker fails', async () => {
	const bootstrap = vi.fn();
	await expect(startApp(() => Promise.reject(new Error('Worker failed')), bootstrap)).rejects.toThrow('Worker failed');
	expect(bootstrap).not.toHaveBeenCalled();
});
