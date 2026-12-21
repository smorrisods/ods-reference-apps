import { defineConfig, devices } from '@playwright/test';

const port = 4183;

// Tests run against the production build, served by `pnpm preview`. Run `pnpm build` first.
export default defineConfig({
	testDir: './tests',
	testMatch: '**/*.@(e2e|vrt).ts',
	snapshotPathTemplate: '{testDir}/{testFileDir}/vrt-snapshots/{arg}-{projectName}{ext}',
	forbidOnly: !!process.env['CI'],
	retries: process.env['CI'] ? 2 : 0,
	reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/playwright/results.xml' }]],
	use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure', serviceWorkers: 'allow' },
	expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		// A mobile width, taken from the ODS styles breakpoints.
		{ name: 'chromium-mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 400, height: 800 } } },
		// Ready for French when it arrives:
		// { name: 'chromium-fr', use: { ...devices['Desktop Chrome'], locale: 'fr-CA' } },
	],
	webServer: {
		command: 'pnpm preview',
		url: `http://127.0.0.1:${port}`,
		reuseExistingServer: !process.env['CI'],
	},
});
