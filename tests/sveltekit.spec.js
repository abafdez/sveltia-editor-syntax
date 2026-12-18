/**
 * The SvelteKit + mdsvex site: `.svx` posts, the `mdsvex` syntax registered by its admin script and
 * chosen through the `extensions` of the syntax, since the collection has no `syntax` option, and a
 * Callout component whose import is added to the post's `<script>` block when it is inserted. The
 * steps run in order on one test repository, each on what the one before saved, and the last one
 * builds and prerenders the site from the saved files.
 */

import { expect, test } from '@playwright/test';

import { buildWith, getBody, moveCaretToEnd, readContent, SiteCms } from './helpers.js';

const HELLO = 'sites/sveltekit-mdsvex/src/posts/hello.svx';
const PLAIN = 'sites/sveltekit-mdsvex/src/posts/plain.svx';
const COUNTER = 'sites/sveltekit-mdsvex/src/posts/counter.svx';
const UNCLOSED = 'sites/sveltekit-mdsvex/samples/broken.svx';
const IMPORT = "import Callout from '#lib/Callout.svelte';";
const original = readContent('sveltekit');

test.describe.configure({ mode: 'serial' });

/** @type {SiteCms} */
let cms;
let hello = original[HELLO];
let plain = original[PLAIN];
let counter = original[COUNTER];

/**
 * Type into the Text field of the Callout that was just inserted: its text is a required field, and
 * a component can't be saved without it.
 * @param {import('@playwright/test').Locator} body Body field.
 * @param {string} text Text.
 * @param {number} [index] Position of the Callout in the post; the last one by default.
 */
const typeText = async (body, text, index = -1) => {
	const field = body.getByRole('textbox', { name: 'Text', exact: true }).nth(index);

	await field.scrollIntoViewIfNeeded();
	await field.click();
	await cms.page.keyboard.type(text);
};

test.beforeAll(async ({ browser }) => {
	cms = await SiteCms.start(browser, 'sveltekit');
});

test.afterAll(async () => {
	await cms.page.context().close();
});

test('locks Svelte statements and expressions, and saves an edit byte for byte', async () => {
	const editor = await cms.openEntry('Posts', 'Hello mdsvex');
	const body = getBody(editor);

	// The script block, the blocks with their `{:else}`, `{@html}` and the expressions in the prose
	// are locked source, not text to type in
	for (const source of [
		'let count = 3;',
		'{#if count > 2}',
		'{:else}',
		'{/if}',
		'{#each items as item, i}',
		'{/each}',
		"{@html '<em>raw html</em>'}",
		'{count}',
		"{count > 2 ? 'many' : 'few'}"
	]) {
		await expect(body.locator('.syntax-node', { hasText: source }).first(), source).toBeVisible();
	}

	// The Callout is a form once it is on screen; the Markdown in it is a rich text field
	await body.getByRole('group', { name: 'Callout', exact: true }).scrollIntoViewIfNeeded();
	await expect(body.getByRole('textbox', { name: 'Callout Title' })).toHaveValue('Heads up');
	await expect(body.getByRole('radio', { name: 'warning' })).toBeChecked();
	await expect(body.locator('.syntax-node', { hasText: '{items.length}' })).toBeVisible();

	await moveCaretToEnd(body.getByRole('textbox', { name: 'Body' }).getByText('Plain braces typed'));
	await cms.page.keyboard.type(' (edited)');
	await cms.save(editor);

	hello = hello.replace('escaped: \\{ and \\}.', 'escaped: \\{ and \\}. (edited)');
	await cms.expectFile(HELLO, hello);
});

test('edits a component through its form, and only its tag changes', async () => {
	const editor = await cms.openEntry('Posts', 'Hello mdsvex');

	await getBody(editor).getByRole('textbox', { name: 'Callout Title' }).fill('Heads up, edited');
	await cms.save(editor);

	// The tag is written again with its props in the order of the fields: title, then kind
	hello = hello.replace(
		'<Callout kind="warning" title="Heads up">',
		'<Callout title="Heads up, edited" kind="warning">'
	);
	await cms.expectFile(HELLO, hello);
});

test('adds the import with a new script block when a Callout is inserted', async () => {
	const editor = await cms.openEntry('Posts', 'Plain prose');
	const body = getBody(editor);

	await moveCaretToEnd(
		body.getByRole('textbox', { name: 'Body' }).getByText('where the tests insert a callout.')
	);
	await cms.insert(body, 'Callout');
	await body.getByRole('textbox', { name: 'Callout Title' }).fill('Fresh');
	await typeText(body, 'A fresh callout.');
	await cms.save(editor);

	const saved = /** @type {string} */ (await cms.read(PLAIN));

	// The import came with the tag, in a `<script>` block the post didn't have
	expect(saved).toContain(`<script>\n\t${IMPORT}\n</script>`);
	expect(saved).toContain('<Callout title="Fresh"');
	expect(saved).toContain('</Callout>');
	// The text of the post is still there, in front matter order
	expect(saved.startsWith('---\ntitle: Plain prose\n---\n')).toBe(true);
	expect(saved).toContain(
		'A post with no script and no component, where the tests insert a callout.'
	);
	plain = saved;
});

test('adds the import to the script block a post has, and only once', async () => {
	let editor = await cms.openEntry('Posts', 'A post with a script');
	let body = getBody(editor);

	await moveCaretToEnd(body.getByRole('textbox', { name: 'Body' }).getByText('so far.'));
	await cms.insert(body, 'Callout');
	await body.getByRole('textbox', { name: 'Callout Title' }).fill('Counted');
	await typeText(body, 'Counted.');
	await cms.save(editor);

	const saved = /** @type {string} */ (await cms.read(COUNTER));

	// The import is the first line of the block, indented as the block's own code is
	expect(saved).toContain(`<script>\n  ${IMPORT}\n  let n = 2;\n</script>`);
	expect(saved).toContain('<Callout title="Counted"');
	counter = saved;

	// A second Callout in the same post adds no second import
	editor = await cms.openEntry('Posts', 'A post with a script');
	body = getBody(editor);
	await moveCaretToEnd(body.getByRole('textbox', { name: 'Body' }).getByText('so far.'));
	await cms.insert(body, 'Callout');
	// It comes right after the paragraph, in front of the first one
	await typeText(body, 'Twice.', 0);
	await cms.save(editor);

	const twice = /** @type {string} */ (await cms.read(COUNTER));

	expect(twice.split(IMPORT)).toHaveLength(2);
	expect(twice.match(/<Callout/g)).toHaveLength(2);
	counter = twice;
});

test('warns about a block that is never closed', async () => {
	const editor = await cms.openEntry('Samples', 'An unclosed block');

	await expect(editor.getByRole('alert')).toContainText('isn’t closed');
	await expect(editor.getByRole('alert')).toContainText(/\{#if\}\W+tag on line 8 isn’t closed/);
	expect(await cms.read(UNCLOSED)).toBe(original[UNCLOSED]);
});

test('builds and prerenders with the saved posts', async () => {
	const site = buildWith('sveltekit', { [HELLO]: hello, [PLAIN]: plain, [COUNTER]: counter });
	const page = site.read('posts/hello.html');

	expect(page).toContain('(edited)');
	expect(page).toContain('<strong>Heads up, edited</strong>');
	expect(page).toContain('data-callout="warning"');
	expect(page).toContain('<em>raw html</em>');
	expect(site.read('posts/plain.html')).toContain('<strong>Fresh</strong>');
	expect(site.read('posts/plain.html')).toContain('data-callout="info"');
	expect(site.read('posts/counter.html').match(/data-callout/g)).toHaveLength(2);
});
