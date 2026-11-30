import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MockProgrammeApp from './mock-programme-app';

const registerMockWorker = vi.hoisted(() => vi.fn());
vi.mock('../mocks/browser', () => ({ registerMockWorker }));
vi.mock('./programme-list', () => ({ default: () => <div>Programme list</div> }));

beforeEach(() => registerMockWorker.mockReset());
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it('waits for the worker before rendering the programme list', async () => {
	let resolveWorker: () => void = () => {
		throw new Error('The worker has not started.');
	};
	registerMockWorker.mockImplementationOnce(() => new Promise<void>((resolve) => (resolveWorker = resolve)));

	render(<MockProgrammeApp />);
	await waitFor(() => expect(registerMockWorker).toHaveBeenCalledOnce());
	expect(screen.getByRole('status').textContent).toContain('Starting the mock API');
	expect(screen.queryByText('Programme list')).toBeNull();
	resolveWorker();
	expect(await screen.findByText('Programme list')).toBeTruthy();
});

it('shows an error when the worker fails to start', async () => {
	const error = new Error('Worker failed');
	registerMockWorker.mockRejectedValueOnce(error);
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	render(<MockProgrammeApp />);
	expect((await screen.findByRole('alert')).textContent).toContain('Unable to start the mock API.');
	expect(log).toHaveBeenCalledWith('Unable to start the mock API worker.', error);
	expect(screen.queryByText('Programme list')).toBeNull();
});
