import { defineConfig, devices } from '@playwright/test';
import { getBase, getTarget } from './targets.mjs';

const target = getTarget('nextjs');
const profile = process.env.ODS_E2E_PROFILE;
const mode = process.env.ODS_TEST_MODE;
if (!['e2e', 'vrt'].includes(mode)) throw new Error('Expected ODS_TEST_MODE: e2e or vrt.');
const base = getBase(target.name, profile);
const url = `http://127.0.0.1:${target.port}${base}`;

export default defineConfig({
	testDir: './tests',
	testMatch: `**/*.${mode}.mjs`,
	snapshotPathTemplate: '{testDir}/{testFileDir}/vrt-snapshots/{arg}-{projectName}{ext}',
	updateSnapshots: 'none',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	outputDir: `test-results/${mode}/${profile}`,
	reporter: [
		['list'],
		['html', { outputFolder: `playwright-report/${mode}/${profile}`, open: 'never' }],
		['junit', { outputFile: `test-results/junit/${target.name}/${mode}/${profile}/results.xml` }],
	],
	use: { baseURL: url, trace: 'retain-on-failure', serviceWorkers: 'allow' },
	expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled', caret: 'hide' } },
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		{ name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
	],
	webServer: {
		command: 'node preview.mjs',
		url,
		reuseExistingServer: false,
		timeout: 30_000,
		gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
	},
});
