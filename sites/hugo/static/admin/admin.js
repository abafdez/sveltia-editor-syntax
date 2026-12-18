/**
 * The admin script of the Hugo site: registers the `hugo` syntax from the demo's syntaxes/ folder,
 * which the CMS server serves, and the components of the site, written as the shortcodes of
 * layouts/shortcodes/ with the `tag` option. Then it starts the CMS.
 */

const { createHugoSyntax } = await import(`${window.DEMO_CMS_URL}/syntaxes/hugo.js`);

/** @type {any} */
const CMS = /** @type {any} */ (window).CMS;

// The editor can't see the templates of the shortcodes, so it is told which ones come in pairs
CMS.registerEditorSyntax(
	'hugo',
	createHugoSyntax({ paired: ['note', 'columns', 'column', 'details'] })
);

// A paired shortcode with a title and Markdown inside. Written with `%` by default, so Hugo renders
// the content as Markdown; a `{{< note >}}` already in a file keeps its own form.
CMS.registerEditorComponent({
	id: 'hugo-note',
	label: 'Note',
	icon: 'sticky_note_2',
	tag: { syntax: 'hugo', name: 'note', variant: '%' },
	fields: [
		{ name: 'title', label: 'Note Title', widget: 'string', required: false },
		{ name: 'children', label: 'Text', widget: 'richtext', required: false }
	],
	// The preview of the component in the editor; without one, a paired shortcode shows as code
	// around its content
	toPreview: ({ title, children }) => {
		const element = document.createElement('aside');
		const body = document.createElement('div');

		element.dataset.hugoNote = '';
		element.style.cssText =
			'border-left: 4px solid #3b82f6; background: #eff6ff; padding: 4px 12px; margin: 8px 0;';

		if (title) {
			const heading = document.createElement('strong');

			heading.textContent = title;
			element.append(heading);
		}

		element.append(body);

		// The text is Markdown, which can hold other shortcodes, notes included
		const destroy = CMS.renderRichText(body, children ?? '', { fieldConfig: { syntax: 'hugo' } });

		element.addEventListener('Unmount', destroy);

		return element;
	}
});

// Hugo's own `figure`: a standalone shortcode with named parameters
CMS.registerEditorComponent({
	id: 'hugo-figure',
	label: 'Figure',
	icon: 'image',
	tag: { syntax: 'hugo', name: 'figure', variant: '<' },
	fields: [
		{ name: 'src', label: 'Image', widget: 'string' },
		{ name: 'alt', label: 'Alternative text', widget: 'string', required: false },
		{ name: 'caption', label: 'Caption', widget: 'string', required: false },
		{ name: 'width', label: 'Width', widget: 'number', required: false }
	]
});

// Columns hold columns
CMS.registerEditorComponent({
	id: 'hugo-columns',
	label: 'Columns',
	icon: 'view_column',
	tag: { syntax: 'hugo', name: 'columns', variant: '<' },
	fields: [{ name: 'children', label: 'Columns', widget: 'richtext', required: false }]
});

CMS.registerEditorComponent({
	id: 'hugo-column',
	label: 'Column',
	icon: 'view_agenda',
	tag: { syntax: 'hugo', name: 'column', variant: '<' },
	fields: [
		{ name: 'width', label: 'Width', widget: 'string', required: false },
		{ name: 'children', label: 'Content', widget: 'richtext', required: false }
	]
});

// A shortcode that can hold itself
CMS.registerEditorComponent({
	id: 'hugo-details',
	label: 'Details',
	icon: 'expand_circle_down',
	tag: { syntax: 'hugo', name: 'details', variant: '%' },
	fields: [
		{ name: 'summary', label: 'Summary', widget: 'string', required: false },
		{ name: 'open', label: 'Open', widget: 'boolean', required: false },
		{ name: 'children', label: 'Content', widget: 'richtext', required: false }
	]
});

CMS.init();
