export async function startApp(startMocks: () => Promise<void>, bootstrap: () => Promise<unknown>) {
	await startMocks();
	await bootstrap();
}
