import { defineConfig, devices } from '@playwright/test';
import { getBase, getTarget } from './targets.mjs';

const target = getTarget(process.env.ODS_E2E_APP);
const profile = process.env.ODS_E2E_PROFILE;
const base = getBase(target.name, profile);
const url = `http://127.0.0.1:${target.port}${base}`;

export default defineConfig({
	testDir: './tests',
	testMatch: '**/*.e2e.mjs',
	forbidOnly: !!process.env.CI,
	retries: 0,
	outputDir: `test-results/${target.name}/${profile}`,
	reporter: [['list'], ['html', { outputFolder: `playwright-report/${target.name}/${profile}`, open: 'never' }]],
	use: { baseURL: url, trace: 'retain-on-failure', serviceWorkers: 'allow' },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: 'node preview.mjs',
		url,
		reuseExistingServer: false,
		timeout: 30_000,
		gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
	},
});
