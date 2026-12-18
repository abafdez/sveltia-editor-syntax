/**
 * The CMS server: serves the Sveltia CMS build and the syntaxes of the demo on one port, with the
 * headers that let a site on another port load them. It also serves the admin page of each site
 * from its folder, which the tests use instead of starting the sites.
 *
 * Usage: node scripts/serve.js [port]. The default is CMS_PORT, 5340.
 */

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CMS_DIST, CMS_PORT, root, sites } from './lib.js';

/**
 * Directories served under each URL path prefix, the longest first.
 * @type {[string, string][]}
 */
const MOUNTS = [
	['/syntaxes/', path.join(root, 'syntaxes')],
	...Object.values(sites).map(
		/** @returns {[string, string]} */ ({ name, adminDir }) => [
			`/sites/${name}/admin/`,
			path.join(root, adminDir)
		]
	),
	['/', CMS_DIST]
];

/** Media types by file extension. */
const MEDIA_TYPES = /** @type {Record<string, string>} */ ({
	'.css': 'text/css',
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.json': 'application/json',
	'.map': 'application/json',
	'.mjs': 'text/javascript',
	'.svg': 'image/svg+xml',
	'.wasm': 'application/wasm',
	'.yaml': 'application/yaml',
	'.yml': 'application/yaml'
});

/**
 * Resolve a URL path to a file.
 * @param {string} pathname URL path.
 * @returns {Promise<string | undefined>} File path, or `undefined` if there is no such file.
 */
const resolveFile = async (pathname) => {
	const [prefix, dir] = /** @type {[string, string]} */ (
		MOUNTS.find(([key]) => pathname.startsWith(key))
	);

	try {
		let filePath = path.join(dir, decodeURIComponent(pathname.slice(prefix.length)));

		// Don't let `..` escape the folder
		if (filePath !== dir && !filePath.startsWith(`${dir}${path.sep}`)) {
			return undefined;
		}

		if ((await stat(filePath)).isDirectory()) {
			filePath = path.join(filePath, 'index.html');
			await stat(filePath);
		}

		return filePath;
	} catch {
		return undefined;
	}
};

/**
 * Start the server.
 * @param {number} port Port.
 * @returns {Promise<import('node:http').Server>} Server.
 */
export const serve = (port) =>
	new Promise((resolve, reject) => {
		const server = createServer(async (req, res) => {
			const filePath = await resolveFile(new URL(req.url ?? '/', 'http://localhost').pathname);

			if (!filePath) {
				res.writeHead(404).end();

				return;
			}

			res.writeHead(200, {
				'Content-Type': MEDIA_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
				// The sites are on other ports, and load the bundle and the syntaxes as modules
				'Access-Control-Allow-Origin': '*',
				'Cache-Control': 'no-cache'
			});
			createReadStream(filePath)
				.on('error', () => res.destroy())
				.pipe(res);
		});

		server.on('error', reject);
		server.listen(port, () => resolve(server));
	});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const port = Number(process.argv[2] ?? CMS_PORT);

	await serve(port);
	console.info(`CMS server: http://localhost:${port}/sveltia-cms.js, syntaxes at /syntaxes/`);
}
