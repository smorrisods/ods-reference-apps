import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MockProgramApp from './mock-program-app';

const registerMockWorker = vi.hoisted(() => vi.fn());
vi.mock('../mocks/browser', () => ({ registerMockWorker }));
vi.mock('./program-list', () => ({ default: () => <div>Program list</div> }));

beforeEach(() => registerMockWorker.mockReset());
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it('waits for the worker before rendering the program list', async () => {
	let resolveWorker: () => void = () => {
		throw new Error('The worker has not started.');
	};
	registerMockWorker.mockImplementationOnce(() => new Promise<void>((resolve) => (resolveWorker = resolve)));

	render(<MockProgramApp />);
	await waitFor(() => expect(registerMockWorker).toHaveBeenCalledOnce());
	expect(screen.getByRole('status').textContent).toContain('Starting the mock API');
	expect(screen.queryByText('Program list')).toBeNull();
	resolveWorker();
	expect(await screen.findByText('Program list')).toBeTruthy();
});

it('shows an error when the worker fails to start', async () => {
	const error = new Error('Worker failed');
	registerMockWorker.mockRejectedValueOnce(error);
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	render(<MockProgramApp />);
	expect((await screen.findByRole('alert')).textContent).toContain('Unable to start the mock API.');
	expect(log).toHaveBeenCalledWith('Unable to start the mock API worker.', error);
	expect(screen.queryByText('Program list')).toBeNull();
});
