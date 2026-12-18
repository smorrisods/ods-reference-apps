import assert from 'node:assert/strict';
import { test } from 'node:test';

test('isolates reports by mode and profile and applies CI visual settings', async () => {
	const previous = {
		CI: process.env.CI,
		ODS_TEST_MODE: process.env.ODS_TEST_MODE,
		ODS_E2E_PROFILE: process.env.ODS_E2E_PROFILE,
	};
	const reports = new Set();
	try {
		for (const mode of ['e2e', 'vrt']) {
			for (const profile of ['root', 'subpath']) {
				for (const ci of [false, true]) {
					if (ci) process.env.CI = '1';
					else delete process.env.CI;
					process.env.ODS_TEST_MODE = mode;
					process.env.ODS_E2E_PROFILE = profile;
					const { default: config } = await import(`./playwright.config.mjs?${mode}-${profile}-${ci}`);
					assert.equal(config.retries, ci ? 2 : 0);
					assert.deepEqual(
						config.projects.map(({ name }) => name),
						['chromium', 'firefox', 'webkit', 'mobile-chromium'],
					);
					assert.equal(config.expect.toHaveScreenshot.maxDiffPixelRatio, 0.02);
					assert.equal(config.expect.toHaveScreenshot.maxDiffPixels, undefined);
					assert.equal(config.snapshotPathTemplate, '{testDir}/{testFileDir}/vrt-snapshots/{arg}-{projectName}{ext}');
					const [, junit] = config.reporter.find(([name]) => name === 'junit');
					assert.equal(junit.outputFile, `test-results/junit/nextjs/${mode}/${profile}/results.xml`);
					reports.add(junit.outputFile);
				}
			}
		}
		assert.equal(reports.size, 4);
	} finally {
		for (const [key, value] of Object.entries(previous)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
});
