export async function startMocks() {
	const { startMockWorker } = await import('@ods-reference/mock-api/browser');
	await startMockWorker({ serviceWorker: { url: new URL('mockServiceWorker.js', document.baseURI).pathname } });
}
