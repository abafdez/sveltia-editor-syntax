/**
 * The Astro + MDX site: `.mdx` posts, opened with the MDX syntax built into Sveltia CMS because of
 * their extension (the collection has no `syntax` option), and Callout and Badge components
 * registered with the `jsx` option, whose `import` lines are added to the post when one is
 * inserted. The steps run in order on one test repository, each on what the one before saved, and
 * the last one builds the site from the saved files.
 */

import { expect, test } from '@playwright/test';

import { buildWith, getBody, moveCaretToEnd, readContent, SiteCms, typeText } from './helpers.js';

const HELLO = 'sites/astro-mdx/src/content/posts/hello.mdx';
const PLAIN = 'sites/astro-mdx/src/content/posts/plain.mdx';
const COUNTER = 'sites/astro-mdx/src/content/posts/counter.mdx';
const UNCLOSED = 'sites/astro-mdx/samples/broken.mdx';
const CALLOUT_IMPORT = "import Callout from '../../components/Callout.astro';";
const BADGE_IMPORT = "import Badge from '../../components/Badge.astro';";
const original = readContent('astro');

test.describe.configure({ mode: 'serial' });

/** @type {SiteCms} */
let cms;
let hello = original[HELLO];
let plain = original[PLAIN];
let counter = original[COUNTER];

test.beforeAll(async ({ browser }) => {
	cms = await SiteCms.start(browser, 'astro');
});

test.afterAll(async () => {
	await cms.page.context().close();
});

test('locks MDX statements and expressions, and saves an edit byte for byte', async () => {
	const editor = await cms.openEntry('Posts', 'Hello MDX');
	const body = getBody(editor);

	// The statements and the expressions are locked source, not text to type in
	for (const source of [
		CALLOUT_IMPORT,
		BADGE_IMPORT,
		'export const year = 2026;',
		'{1 + 1}',
		'{year}'
	]) {
		await expect(body.locator('.syntax-node', { hasText: source }).first(), source).toBeVisible();
	}

	// The Callouts are forms, one inside the other, and the Badge is a component within the line
	const callouts = body.getByRole('group', { name: 'Callout', exact: true });

	await callouts.first().scrollIntoViewIfNeeded();
	await expect(callouts).toHaveCount(2);
	// The one inside the other is drawn once it is on screen too
	await callouts.last().scrollIntoViewIfNeeded();
	await expect(body.getByRole('textbox', { name: 'Callout Title' })).toHaveCount(2);
	await expect(body.getByRole('textbox', { name: 'Callout Title' }).first()).toHaveValue(
		'Heads up'
	);
	await expect(body.getByRole('textbox', { name: 'Callout Title' }).last()).toHaveValue('Inside');
	// Only the inner one has a kind
	await expect(body.getByRole('radio', { name: 'warning' }).first()).not.toBeChecked();
	await expect(body.getByRole('radio', { name: 'warning' }).last()).toBeChecked();
	await expect(body.getByRole('textbox', { name: 'Label' })).toHaveValue('draft');

	await moveCaretToEnd(body.getByRole('textbox', { name: 'Body' }).getByText('The last paragraph'));
	await cms.page.keyboard.type(' (edited)');
	await cms.save(editor);

	hello = hello.replace('after the components.', 'after the components. (edited)');
	await cms.expectFile(HELLO, hello);
});

test('edits a component through its form, and only its tag changes', async () => {
	const editor = await cms.openEntry('Posts', 'Hello MDX');
	const body = getBody(editor);

	await body.getByRole('group', { name: 'Callout', exact: true }).first().scrollIntoViewIfNeeded();
	await body.getByRole('textbox', { name: 'Callout Title' }).first().fill('Heads up, edited');
	await cms.save(editor);

	// The Callout that was edited is written again; the inner one, the Badge and the statements are
	// still as written, with the props in an order the fields would not write them
	hello = hello.replace('<Callout title="Heads up">', '<Callout title="Heads up, edited">');
	await cms.expectFile(HELLO, hello);
	expect(hello).toContain('<Callout kind="warning" title="Inside">');
	expect(hello).toContain("<Badge label='draft' />");
});

test('adds both imports, once, to a post that has none', async () => {
	let editor = await cms.openEntry('Posts', 'Plain MDX');
	let body = getBody(editor);
	const paragraph = body.getByRole('textbox', { name: 'Body' }).getByText('where the tests insert');

	// The Badge first: once text is typed in a Callout's field, the editor's toolbar stays disabled
	// for a while and the Insert button can't be clicked, so a component goes last
	await moveCaretToEnd(paragraph);
	await cms.insert(body, 'Badge');
	await body.getByRole('textbox', { name: 'Label' }).fill('new');
	await moveCaretToEnd(paragraph);
	await cms.insert(body, 'Callout');
	await body.getByRole('textbox', { name: 'Callout Title' }).fill('Fresh');
	await typeText(cms.page, body, 'A fresh callout.');
	await cms.save(editor);

	let saved = /** @type {string} */ (await cms.read(PLAIN));

	// Each import came with its tag, after the front matter and before the text
	expect(saved.startsWith('---\ntitle: Plain MDX\n---\n')).toBe(true);
	expect(saved).toContain(CALLOUT_IMPORT);
	expect(saved).toContain(BADGE_IMPORT);
	expect(saved.indexOf(CALLOUT_IMPORT)).toBeLessThan(saved.indexOf('A post with no import'));
	expect(saved).toContain('<Callout title="Fresh">');
	expect(saved).toContain('A fresh callout.');
	expect(saved).toContain('<Badge label="new" />');

	// A second Callout and a second Badge add no second import
	editor = await cms.openEntry('Posts', 'Plain MDX');
	body = getBody(editor);
	await moveCaretToEnd(
		body.getByRole('textbox', { name: 'Body' }).getByText('where the tests insert')
	);
	await cms.insert(body, 'Badge');
	// It comes in front of the one already at the caret
	await body.getByRole('textbox', { name: 'Label' }).first().fill('again');
	await cms.save(editor);

	saved = /** @type {string} */ (await cms.read(PLAIN));
	expect(saved.split(CALLOUT_IMPORT)).toHaveLength(2);
	expect(saved.split(BADGE_IMPORT)).toHaveLength(2);
	expect(saved.match(/<Badge/g)).toHaveLength(2);
	plain = saved;
});

test('adds the import a post lacks, next to the one it has, and only once', async () => {
	let editor = await cms.openEntry('Posts', 'A post with an import');
	let body = getBody(editor);
	const paragraph = body.getByRole('textbox', { name: 'Body' }).getByText('so far.');

	await moveCaretToEnd(paragraph);
	await cms.insert(body, 'Badge');
	await body.getByRole('textbox', { name: 'Label' }).fill('counted');
	await moveCaretToEnd(paragraph);
	await cms.insert(body, 'Callout');
	await body.getByRole('textbox', { name: 'Callout Title' }).fill('Counted');
	await typeText(cms.page, body, 'Counted.');
	await cms.save(editor);

	let saved = /** @type {string} */ (await cms.read(COUNTER));

	// The Callout's import joins the Badge's, which was there already and is not repeated
	expect(saved).toContain(CALLOUT_IMPORT);
	expect(saved.split(BADGE_IMPORT)).toHaveLength(2);
	expect(saved.split(CALLOUT_IMPORT)).toHaveLength(2);
	expect(saved).toContain('export const n = 2;');
	expect(saved).toContain('<Callout title="Counted">');
	expect(saved).toContain('<Badge label="counted" />');

	// A second Callout adds no second import
	editor = await cms.openEntry('Posts', 'A post with an import');
	body = getBody(editor);
	await moveCaretToEnd(body.getByRole('textbox', { name: 'Body' }).getByText('so far.'));
	await cms.insert(body, 'Callout');
	await typeText(cms.page, body, 'Twice.', 0);
	await cms.save(editor);

	saved = /** @type {string} */ (await cms.read(COUNTER));
	expect(saved.split(CALLOUT_IMPORT)).toHaveLength(2);
	expect(saved.match(/<Callout/g)).toHaveLength(2);
	counter = saved;
});

test('warns about a component that is never closed', async () => {
	const editor = await cms.openEntry('Samples', 'A broken post');

	await expect(editor.getByRole('alert')).toContainText('isn’t closed');
	await expect(editor.getByRole('alert')).toContainText(/<Callout>\W+tag on line 3 isn’t closed/);
	expect(await cms.read(UNCLOSED)).toBe(original[UNCLOSED]);
});

test('builds with the saved posts', async () => {
	const site = buildWith('astro', { [HELLO]: hello, [PLAIN]: plain, [COUNTER]: counter });
	const page = site.read('posts/hello/index.html');

	expect(page).toContain('after the components. (edited)');
	// Astro adds a scoping attribute to the elements of its components
	expect(page).toMatch(/<strong[^>]*>Heads up, edited<\/strong>/);
	expect(page).toContain('data-callout="warning"');
	expect(page).toContain('2026');
	expect(page).toContain('draft');

	const plainPage = site.read('posts/plain/index.html');

	expect(plainPage).toMatch(/<strong[^>]*>Fresh<\/strong>/);
	expect(plainPage).toContain('A fresh callout.');
	expect(plainPage.match(/data-badge/g)).toHaveLength(2);

	const counterPage = site.read('posts/counter/index.html');

	expect(counterPage.match(/data-callout/g)).toHaveLength(2);
	expect(counterPage).toContain('counted');
});
