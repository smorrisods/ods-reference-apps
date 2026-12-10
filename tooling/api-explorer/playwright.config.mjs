import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const port = 4184;
export default defineConfig({
	testDir: '.',
	testMatch: 'explorer.spec.mjs',
	use: { baseURL: `http://127.0.0.1:${port}`, browserName: 'chromium' },
	webServer: {
		command: 'pnpm exec vite --config tooling/api-explorer/vite.config.mjs',
		cwd: fileURLToPath(new URL('../..', import.meta.url)),
		env: { API_EXPLORER_PORT: String(port) },
		url: `http://127.0.0.1:${port}/`,
		reuseExistingServer: false,
	},
});
