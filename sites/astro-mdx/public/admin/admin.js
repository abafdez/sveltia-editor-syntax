/**
 * The admin script of the Astro + MDX site. MDX is built into Sveltia CMS 5.11, so there is no
 * syntax to register: only the components of the site, written as JSX elements with the `jsx`
 * option. Inserting one adds its `import` to the post, if it isn't there yet.
 */

/** @type {any} */
const CMS = /** @type {any} */ (window).CMS;

// A block component with a title, Markdown inside, and itself inside
CMS.registerEditorComponent({
	id: 'callout',
	label: 'Callout',
	icon: 'campaign',
	jsx: { name: 'Callout', import: "import Callout from '../../components/Callout.astro';" },
	fields: [
		{ name: 'title', label: 'Callout Title', widget: 'string', required: false },
		{
			name: 'kind',
			label: 'Kind',
			widget: 'select',
			options: ['info', 'warning'],
			required: false
		},
		{ name: 'children', label: 'Text', widget: 'richtext', required: false }
	]
});

// A component within a line of text
CMS.registerEditorComponent({
	id: 'badge',
	label: 'Badge',
	icon: 'sell',
	jsx: {
		name: 'Badge',
		import: "import Badge from '../../components/Badge.astro';",
		inline: true
	},
	fields: [{ name: 'label', label: 'Label', widget: 'string' }]
});

CMS.init();
