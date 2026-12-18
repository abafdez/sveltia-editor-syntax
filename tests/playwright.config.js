import { defineConfig } from '@playwright/test';

import { CMS_PORT } from '../scripts/lib.js';

export default defineConfig({
	testDir: '.',
	testMatch: '**/*.spec.js',
	outputDir: '../test-results',
	// The tests of a site run one after the other, each on what the one before saved; the three
	// sites run side by side. Building a site is the slow part.
	fullyParallel: false,
	workers: 3,
	timeout: 180_000,
	expect: { timeout: 10_000 },
	reporter: [['list']],
	use: {
		timezoneId: 'UTC',
		locale: 'en-US',
		trace: 'retain-on-failure'
	},
	projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
	webServer: {
		// The CMS server also serves the admin page of each site, so the tests need no site running.
		// An existing one, from `pnpm dev`, serves the same files, so it is reused.
		command: `node scripts/serve.js ${CMS_PORT}`,
		cwd: '..',
		url: `http://localhost:${CMS_PORT}/sveltia-cms.js`,
		reuseExistingServer: true
	}
});
