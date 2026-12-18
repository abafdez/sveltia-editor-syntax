/**
 * The Hugo site: the `hugo` syntax registered by its admin script, and its components written as
 * shortcodes. The steps run in order on one test repository, each on what the one before saved, and
 * the last one builds the site with Hugo from the saved files.
 */

import { expect, test } from '@playwright/test';

import { buildWith, getBody, moveCaretToEnd, readContent, SiteCms } from './helpers.js';

const SHORTCODES = 'sites/hugo/content/posts/shortcodes.md';
const NESTED = 'sites/hugo/content/posts/nested.md';
const UNCLOSED = 'sites/hugo/samples/unclosed.md';
const original = readContent('hugo');

test.describe.configure({ mode: 'serial' });

/** @type {SiteCms} */
let cms;
let shortcodes = original[SHORTCODES];
let nested = original[NESTED];

test.beforeAll(async ({ browser }) => {
	cms = await SiteCms.start(browser, 'hugo');
});

test.afterAll(async () => {
	await cms.page.context().close();
});

test('locks the shortcodes that are not components, and saves an edit byte for byte', async () => {
	const editor = await cms.openEntry('Posts', 'Shortcodes of every shape');
	const body = getBody(editor);

	// `param` in the prose and the escaped shortcode are locked source; a `ref` link is a link
	await expect(body.locator('.syntax-node', { hasText: '{{< param "version" >}}' })).toHaveCount(1);
	await expect(
		body.locator('.syntax-node', { hasText: '{{</* param "version" */>}}' })
	).toHaveCount(1);
	await expect(body.getByRole('link', { name: 'the guide' })).toBeVisible();
	// The note and the figure are forms; the fields of a component are drawn once it is on screen
	await body.getByRole('group', { name: 'Figure', exact: true }).scrollIntoViewIfNeeded();
	await expect(body.getByRole('textbox', { name: 'Note Title' })).toHaveValue('Heads up');
	await expect(body.getByRole('textbox', { name: 'Caption' })).toHaveValue('Shown "as is"');

	await moveCaretToEnd(
		body
			.getByRole('textbox', { name: 'Body' })
			.getByText('A closing paragraph, left alone by every edit.')
	);
	await cms.page.keyboard.type(' (edited)');
	await cms.save(editor);

	shortcodes = shortcodes.replace('by every edit.', 'by every edit. (edited)');
	await cms.expectFile(SHORTCODES, shortcodes);
});

test('edits a component through its form, and only its tag changes', async () => {
	const editor = await cms.openEntry('Posts', 'Shortcodes of every shape');

	await getBody(editor).getByRole('textbox', { name: 'Note Title' }).fill('Heads up, edited');
	await cms.save(editor);

	shortcodes = shortcodes.replace('title="Heads up"', 'title="Heads up, edited"');
	await cms.expectFile(SHORTCODES, shortcodes);
});

test('opens nested shortcodes as components, and inserts a note in its default form', async () => {
	const editor = await cms.openEntry('Posts', 'Nested shortcodes');
	const body = getBody(editor);

	// Columns hold columns, a column holds a note, and details hold details
	await body.getByRole('group', { name: 'Details', exact: true }).first().scrollIntoViewIfNeeded();
	await expect(body.getByRole('textbox', { name: 'Summary' })).toHaveCount(2);
	await body.getByRole('group', { name: 'Column', exact: true }).nth(1).scrollIntoViewIfNeeded();
	await expect(body.getByRole('textbox', { name: 'Note Title' })).toHaveCount(1);

	await moveCaretToEnd(
		body.getByRole('textbox', { name: 'Body' }).getByText('Prose after, which the tests edit too.')
	);
	await cms.insert(body, 'Note');
	await body.getByRole('textbox', { name: 'Note Title' }).last().fill('Fresh');
	await cms.save(editor);

	const saved = /** @type {string} */ (await cms.read(NESTED));

	// The default form of the component is `%`, written with no content
	expect(saved).toContain('{{% note title="Fresh" %}}{{% /note %}}');
	// Nothing else changed
	expect(saved.replace('\n\n{{% note title="Fresh" %}}{{% /note %}}', '')).toBe(nested);
	nested = saved;
});

test('warns about a shortcode that is never closed', async () => {
	const editor = await cms.openEntry('Samples', 'An unclosed shortcode');

	await expect(editor.getByRole('alert')).toContainText('isn’t closed');
	await expect(editor.getByRole('alert')).toContainText('{{% note %}}');
	expect(await cms.read(UNCLOSED)).toBe(original[UNCLOSED]);
});

test('builds with the saved posts', async () => {
	const site = buildWith('hugo', { [SHORTCODES]: shortcodes, [NESTED]: nested });
	const page = site.read('posts/shortcodes/index.html');
	const nestedPage = site.read('posts/nested/index.html');

	expect(page).toContain('(edited)');
	expect(page).toContain('<strong>Heads up, edited</strong>');
	expect(page).toContain('<figcaption>');
	expect(page).toContain('href="http://localhost:5343/posts/guide/"');
	expect(nestedPage).toContain('data-columns');
	expect(nestedPage).toMatch(/<strong>Fresh<\/strong>/);
	expect(nestedPage.match(/<details/g)).toHaveLength(2);
});
