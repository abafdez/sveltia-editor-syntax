/**
 * Set the demo up: fetch the submodules, install the packages, build Sveltia UI and then Sveltia
 * CMS against it. Safe to run again; `pnpm install` runs it too (as `postinstall`) and builds only
 * what isn't built yet.
 *
 * Usage: node scripts/setup.js [--rebuild]. Use `pnpm run setup`: `pnpm setup` is a pnpm command.
 */

import { existsSync } from 'node:fs';
import path from 'node:path';

import { CMS_DIST, isCmsBuilt, root, run } from './lib.js';

const isPostinstall = process.env.npm_lifecycle_event === 'postinstall';
const rebuild = process.argv.includes('--rebuild');
const ui = path.join(root, 'packages/sveltia-ui');
const uiBuilt = () => existsSync(path.join(ui, 'dist/index.js'));

if (!existsSync(path.join(ui, 'package.json'))) {
	run('git', ['submodule', 'update', '--init', '--recursive']);
}

// `pnpm install` has already run when this is its `postinstall`
if (!isPostinstall) {
	run('pnpm', ['install']);
}

if (rebuild || !uiBuilt()) {
	// The whole build: `svelte-package` alone leaves out files the CMS imports
	run('pnpm', ['--filter', '@sveltia/ui', 'build']);
}

if (rebuild || !isCmsBuilt()) {
	// @sveltia/ui is the one in packages/sveltia-ui here: see `overrides` in pnpm-workspace.yaml
	run('pnpm', ['--filter', '@sveltia/cms', 'build']);
}

console.info(`\nReady: the CMS is in ${path.relative(root, CMS_DIST)}. Next: pnpm dev, pnpm test.`);
