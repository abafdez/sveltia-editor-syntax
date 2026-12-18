/**
 * Build the three sites, each with its own framework: Astro, Hugo and SvelteKit. The output stays
 * in each site's folder (`dist`, `public`, `build`), which git ignores.
 *
 * Usage: node scripts/build.js [astro] [hugo] [sveltekit]. Without arguments, all three.
 */

import path from 'node:path';

import { pnpmExec, root, sites } from './lib.js';

const wanted = new Set(process.argv.slice(2));

for (const [key, site] of Object.entries(sites)) {
	if (wanted.size === 0 || wanted.has(key)) {
		console.info(`\n== ${site.label}`);
		pnpmExec(path.relative(root, path.join(root, site.dir)), site.build);
	}
}
