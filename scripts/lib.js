/**
 * Shared by the scripts: the folders, the ports and the sites of the demo, and small helpers to run
 * a command. Node only, no dependencies, so `scripts/setup.js` works before `pnpm install`.
 */

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root, the folder that holds `.git`. */
export const root = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');

/**
 * Get the port from an environment variable.
 * @param {string} name Name of the variable.
 * @param {number} fallback Default port.
 * @returns {number} Port.
 */
const port = (name, fallback) => Number(process.env[name] || fallback);

/** Port of the CMS server: the Sveltia CMS build and the syntaxes, which the sites load. */
export const CMS_PORT = port('CMS_PORT', 5340);

/**
 * The three sites: the folder of each, the folder of its admin page, and its development server.
 * @type {Record<'astro' | 'hugo' | 'sveltekit', { name: string, label: string, dir: string, adminDir: string, adminPage: string, port: number, dev: string[], build: string[] }>}
 */
export const sites = {
	astro: {
		name: 'astro-mdx',
		label: 'Astro + MDX',
		dir: 'sites/astro-mdx',
		adminDir: 'sites/astro-mdx/public/admin',
		// Astro's dev server doesn't serve the index file of a folder in `public/`
		adminPage: '/admin/index.html',
		port: port('ASTRO_PORT', 5342),
		dev: ['astro', 'dev', '--port', String(port('ASTRO_PORT', 5342))],
		build: ['astro', 'build']
	},
	hugo: {
		name: 'hugo',
		label: 'Hugo',
		dir: 'sites/hugo',
		adminDir: 'sites/hugo/static/admin',
		adminPage: '/admin/',
		port: port('HUGO_PORT', 5343),
		dev: [
			'hugo',
			'server',
			'--port',
			String(port('HUGO_PORT', 5343)),
			'--bind',
			'127.0.0.1',
			'--baseURL',
			`http://localhost:${port('HUGO_PORT', 5343)}/`
		],
		build: ['hugo', '--destination', 'public']
	},
	sveltekit: {
		name: 'sveltekit-mdsvex',
		label: 'SvelteKit + mdsvex',
		dir: 'sites/sveltekit-mdsvex',
		adminDir: 'sites/sveltekit-mdsvex/static/admin',
		// Nor does Vite's, for a folder in `static/`
		adminPage: '/admin/index.html',
		port: port('SVELTEKIT_PORT', 5341),
		dev: ['vite', 'dev', '--port', String(port('SVELTEKIT_PORT', 5341)), '--strictPort'],
		build: ['vite', 'build']
	}
};

/** The bundle of the CMS, which `pnpm build` of sveltia-cms writes. */
export const CMS_DIST = path.join(root, 'packages/sveltia-cms/package/dist');

/**
 * Whether the CMS has been built.
 * @returns {boolean} Result.
 */
export const isCmsBuilt = () => existsSync(path.join(CMS_DIST, 'sveltia-cms.js'));

/**
 * Run a command and wait for it. Exits the process with its code if it fails.
 * @param {string} command Command.
 * @param {string[]} args Arguments.
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv }} [options] Options.
 */
export const run = (command, args, { cwd = root, env } = {}) => {
	console.info(`$ ${[command, ...args].join(' ')}`);

	const { status } = spawnSync(command, args, {
		cwd,
		stdio: 'inherit',
		env: { ...process.env, ...env }
	});

	if (status !== 0) {
		process.exit(status ?? 1);
	}
};

/**
 * Start a long-running command in a process group of its own, so that all of it can be stopped, and
 * print its output with a prefix.
 * @param {string} prefix Prefix of each line.
 * @param {string} command Command.
 * @param {string[]} args Arguments.
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv }} [options] Options.
 * @returns {import('node:child_process').ChildProcess} Process.
 */
export const start = (prefix, command, args, { cwd = root, env } = {}) => {
	const child = spawn(command, args, {
		cwd,
		detached: true,
		stdio: ['ignore', 'pipe', 'pipe'],
		env: { ...process.env, ...env }
	});

	/**
	 * @param {import('node:stream').Readable | null} stream Stream.
	 */
	const pipe = (stream) => {
		let rest = '';

		stream?.on('data', (/** @type {Buffer} */ chunk) => {
			const lines = (rest + chunk.toString()).split('\n');

			rest = /** @type {string} */ (lines.pop());
			lines.forEach((line) => console.info(`[${prefix}] ${line}`));
		});
	};

	pipe(child.stdout);
	pipe(child.stderr);

	return child;
};

/**
 * Stop the processes started with {@link start} when this one ends or is interrupted.
 * @param {import('node:child_process').ChildProcess[]} children Processes.
 */
export const stopOnExit = (children) => {
	const stop = () => {
		children.forEach((child) => {
			try {
				// A negative id is the whole process group
				process.kill(-(/** @type {number} */ (child.pid)), 'SIGTERM');
			} catch {
				// Already gone
			}
		});
	};

	process.on('exit', stop);
	['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) =>
		process.on(signal, () => {
			stop();
			process.exit(0);
		})
	);
};

/**
 * Run a pnpm command in a folder, such as `pnpm exec astro build` in a site.
 * @param {string} dir Folder, relative to the root.
 * @param {string[]} args Arguments of `pnpm exec`.
 * @param {{ env?: NodeJS.ProcessEnv }} [options] Options.
 */
export const pnpmExec = (dir, args, { env } = {}) =>
	run('pnpm', ['exec', ...args], { cwd: path.join(root, dir), env });
