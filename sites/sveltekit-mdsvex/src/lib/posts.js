// The posts, src/posts/*.svx: each file is a Svelte component compiled by mdsvex, with its front
// matter as `metadata`. The samples of the CMS, in samples/, are not in this glob on purpose.

const metadata = import.meta.glob('/src/posts/*.svx', { import: 'metadata', eager: true });
const components = import.meta.glob('/src/posts/*.svx');

/**
 * @param {string} path
 * @returns {string}
 */
const slugOf = (path) =>
	path
		.split('/')
		.pop()
		?.replace(/\.svx$/, '') ?? path;

export const posts = Object.entries(metadata).map(([path, meta]) => ({
	slug: slugOf(path),
	title: String(/** @type {Record<string, unknown>} */ (meta ?? {}).title ?? slugOf(path))
}));

/**
 * The body of a post as a component.
 * @param {string} slug
 * @returns {Promise<import('svelte').Component> | undefined}
 */
export const loadPost = (slug) =>
	Object.entries(components)
		.find(([path]) => slugOf(path) === slug)?.[1]()
		.then((module) => /** @type {{ default: import('svelte').Component }} */ (module).default);
