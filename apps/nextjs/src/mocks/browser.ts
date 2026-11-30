import { isCommonAssetRequest } from 'msw';

let workerStart: Promise<void> | undefined;

export function registerMockWorker(): Promise<void> {
	if (!workerStart) {
		workerStart = import('@ods-reference/mock-api/browser')
			.then(({ startMockWorker }) =>
				startMockWorker({
					serviceWorker: { url: `${process.env.NEXT_PUBLIC_ODS_BASE_PATH ?? ''}/mockServiceWorker.js` },
					onUnhandledFrame({ frame, defaults }) {
						const data: unknown = frame.data;
						if (typeof data === 'object' && data !== null) {
							if (
								frame.protocol === 'http' &&
								'request' in data &&
								data.request instanceof Request &&
								isCommonAssetRequest(data.request)
							) {
								return;
							}
							if (frame.protocol === 'ws' && 'connection' in data) {
								const connection = data.connection;
								if (typeof connection === 'object' && connection !== null && 'client' in connection) {
									const client = connection.client;
									if (typeof client === 'object' && client !== null && 'url' in client && client.url instanceof URL) {
										if (client.url.host === window.location.host && client.url.pathname === '/_next/hmr') return;
									}
								}
							}
						}
						defaults.warn();
					},
				}),
			)
			.then(() => undefined)
			.catch((error: unknown) => {
				workerStart = undefined;
				throw error;
			});
	}
	return workerStart;
}
