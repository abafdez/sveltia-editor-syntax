/**
 * The admin script of the SvelteKit + mdsvex site: registers the `mdsvex` syntax from the demo's
 * syntaxes/ folder, which the CMS server serves, and the one component of the site, written as a
 * Svelte tag with the `tag` option. Then it starts the CMS.
 */

const { createMdsvexSyntax } = await import(`${window.DEMO_CMS_URL}/syntaxes/mdsvex.js`);

/** @type {any} */
const CMS = /** @type {any} */ (window).CMS;

const CALLOUT_IMPORT = "import Callout from '#lib/Callout.svelte';";

/**
 * Add the import of the Callout component to the `<script>` block of the post, or make one. The
 * CMS calls this when a component is inserted, as it does for the `import` of an MDX component.
 * @param {object} args Arguments.
 * @param {{ id: string, tag?: { name: string } }} args.component Component being inserted.
 * @param {string[]} args.statements Source of each `<script>` and `<style>` block of the post.
 * @returns {string | undefined} New source of the first block, or `undefined` to leave it.
 */
const addCalloutImport = ({ component, statements }) => {
	if (
		component.tag?.name !== 'Callout' ||
		statements.some((source) => /\bCallout\b/.test(source))
	) {
		return undefined;
	}

	if (!statements.length) {
		return `<script>\n\t${CALLOUT_IMPORT}\n</script>`;
	}

	// Only the `<script>` of the instance, which comes first; a module script or a style is left
	const [first] = statements;
	const opening = /^<script(?:\s[^>]*)?>/.exec(first)?.[0];

	if (!opening || /\bmodule\b/.test(opening)) {
		return undefined;
	}

	const indent = /^\n([ \t]+)/.exec(first.slice(opening.length))?.[1] ?? '\t';

	return `${opening}\n${indent}${CALLOUT_IMPORT}${first.slice(opening.length)}`;
};

CMS.registerEditorSyntax('mdsvex', {
	...createMdsvexSyntax(),
	onInsertComponent: addCalloutImport
});

CMS.registerEditorComponent({
	id: 'mdsvex-callout',
	label: 'Callout',
	icon: 'campaign',
	tag: { syntax: 'mdsvex', name: 'Callout' },
	fields: [
		{ name: 'title', label: 'Callout Title', widget: 'string', required: false },
		{
			name: 'kind',
			label: 'Kind',
			widget: 'select',
			options: ['info', 'warning'],
			required: false
		},
		{ name: 'children', label: 'Text', widget: 'richtext' }
	]
});

CMS.init();
