/**
 * Start the CMS server and the sites, and print the addresses. Stop everything with Ctrl+C.
 *
 * Usage: node scripts/dev.js [cms] [astro] [hugo] [sveltekit]. Without arguments, all four. The
 * ports are CMS_PORT (5340), SVELTEKIT_PORT (5341), ASTRO_PORT (5342) and HUGO_PORT (5343). Set
 * DEMO_WATCH=1 to rebuild the CMS when its source changes (the server keeps serving the last
 * build, so reload the admin page afterwards).
 */

import path from 'node:path';

import { CMS_PORT, isCmsBuilt, root, run, sites, start, stopOnExit } from './lib.js';
import { serve } from './serve.js';

const wanted = new Set(process.argv.slice(2));
const all = wanted.size === 0;

if (!isCmsBuilt()) {
	run('node', [path.join(root, 'scripts/setup.js')]);
}

/** @type {import('node:child_process').ChildProcess[]} */
const children = [];

stopOnExit(children);

if (all || wanted.has('cms')) {
	await serve(CMS_PORT);

	if (process.env.DEMO_WATCH) {
		children.push(
			start('cms build', 'pnpm', ['exec', 'vite', 'build', '--watch', '--logLevel', 'warn'], {
				cwd: path.join(root, 'packages/sveltia-cms')
			})
		);
	}
}

for (const [key, site] of Object.entries(sites)) {
	if (all || wanted.has(key)) {
		children.push(
			start(site.name, 'pnpm', ['exec', ...site.dev], { cwd: path.join(root, site.dir) })
		);
	}
}

const origin = (/** @type {number} */ port) => `http://localhost:${port}`;
const query = CMS_PORT === 5340 ? '' : `?cms=${origin(CMS_PORT)}`;

console.info('\nOpen the CMS of a site in Chrome, Edge or another Chromium browser, and choose');
console.info('"Work with Local Repository", then the folder of this repository:\n');
console.info(`  CMS server    ${origin(CMS_PORT)}/sveltia-cms.js`);

for (const [key, { label, port, adminPage }] of Object.entries(sites)) {
	if (all || wanted.has(key)) {
		console.info(
			`  ${label.padEnd(13)} ${origin(port)}/  admin: ${origin(port)}${adminPage}${query}`
		);
	}
}

console.info('');
