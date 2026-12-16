import { setupServer } from 'msw/node';
import { handlers } from './handlers.js';

export { HttpResponse, http } from 'msw';

export function createMockServer() {
	return setupServer(...handlers);
}
