export async function registerMockWorker() {
	const { startMockWorker } = await import('@ods-reference/mock-api/browser');
	await startMockWorker({
		serviceWorker: {
			url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
		},
	});
}
