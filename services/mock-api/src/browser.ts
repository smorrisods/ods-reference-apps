import { setupWorker, type SetupWorker } from 'msw/browser';
import { handlers } from './handlers.js';

export function startMockWorker(options?: Parameters<SetupWorker['start']>[0]) {
	return setupWorker(...handlers).start(options);
}
