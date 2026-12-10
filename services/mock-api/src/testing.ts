import { setupServer } from 'msw/node';
import { createHandlers, handlers } from './handlers.js';
import type { ContentData } from './content-types.js';

export { HttpResponse, http } from 'msw';
export type { ContentData } from './content-types.js';

export function createMockServer(content?: ContentData) {
	return setupServer(...(content ? createHandlers(content) : handlers));
}
