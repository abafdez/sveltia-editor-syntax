/**
 * Run the tests: for each site, Playwright opens its admin page on the CMS's test backend, edits
 * and saves, checks the saved file, and builds the site from it. Needs Chromium: it is installed
 * here if it isn't yet.
 *
 * Usage: node scripts/test.js [Playwright arguments], such as `hugo` to run one file.
 */

import { isCmsBuilt, root, run } from './lib.js';

if (!isCmsBuilt()) {
	run('node', ['scripts/setup.js']);
}

run('pnpm', ['exec', 'playwright', 'install', 'chromium']);
run(
	'pnpm',
	['exec', 'playwright', 'test', '-c', 'tests/playwright.config.js', ...process.argv.slice(2)],
	{
		cwd: root
	}
);
