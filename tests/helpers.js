/**
 * What the tests of the three sites share: opening a site's admin page on the `test-repo` backend
 * with the site's content, the few interactions with the editor, and building a site from what the
 * CMS saved.
 */

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect } from '@playwright/test';
import { parse, stringify } from 'yaml';

import { CMS_PORT, root, sites } from '../scripts/lib.js';

/**
 * @import { Browser, Locator, Page } from '@playwright/test';
 * @typedef {keyof typeof sites} SiteKey
 */

/** Name of the folder of the `test-repo` backend in the browser's storage (OPFS). */
const TEST_REPO_DIR_NAME = 'sveltia-cms-test';

/**
 * Folders of each site that its CMS config has collections for, relative to the repository root.
 * @type {Record<SiteKey, string[]>}
 */
const CONTENT_DIRS = {
	astro: ['sites/astro-mdx/src/content/posts', 'sites/astro-mdx/samples'],
	hugo: ['sites/hugo/content/posts', 'sites/hugo/samples'],
	sveltekit: ['sites/sveltekit-mdsvex/src/posts', 'sites/sveltekit-mdsvex/samples']
};

/**
 * Read the files of the content folders of a site: what a test repository starts with.
 * @param {SiteKey} key Site.
 * @returns {Record<string, string>} Content keyed by path from the repository root.
 */
export const readContent = (key) =>
	Object.fromEntries(
		CONTENT_DIRS[key].flatMap((dir) =>
			readdirSync(path.join(root, dir)).map((name) => [
				`${dir}/${name}`,
				readFileSync(path.join(root, dir, name), 'utf8')
			])
		)
	);

/**
 * A site's CMS, in a browser context of its own, on the `test-repo` backend.
 */
export class SiteCms {
	/**
	 * @param {Page} page Page.
	 * @param {SiteKey} key Site.
	 */
	constructor(page, key) {
		this.page = page;
		this.key = key;
		this.origin = `http://localhost:${CMS_PORT}`;
	}

	/**
	 * Open the admin page of a site, with its content in the test repository, and sign in. The page
	 * is the one in the site's folder, served by the CMS server; its config is the site's, with the
	 * backend replaced by the test one.
	 * @param {Browser} browser Browser.
	 * @param {SiteKey} key Site.
	 * @returns {Promise<SiteCms>} The CMS.
	 */
	static async start(browser, key) {
		const context = await browser.newContext();
		const cms = new SiteCms(await context.newPage(), key);

		await context.route(/\/config\.yml(\?.*)?$/, async (route) => {
			const response = await route.fetch();
			const config = parse(await response.text());

			config.backend = { name: 'test-repo' };
			await route.fulfill({ response, body: stringify(config) });
		});
		await cms.page.goto(`${cms.origin}/sites/${sites[key].name}/admin/?cms=${cms.origin}`);
		await cms.seed(readContent(key));
		await cms.page.getByRole('button', { name: 'Work with Test Repository' }).click();
		await expect(cms.page.getByRole('button', { name: 'Show Account Menu' })).toBeVisible();

		return cms;
	}

	/**
	 * Write files to the test repository, before the backend reads them.
	 * @param {Record<string, string>} files Content keyed by path.
	 */
	async seed(files) {
		await this.page.evaluate(
			async ({ rootDirName, entries }) => {
				const rootDir = await (
					await navigator.storage.getDirectory()
				).getDirectoryHandle(rootDirName, { create: true });

				for (const [filePath, content] of entries) {
					const segments = filePath.split('/');
					const fileName = /** @type {string} */ (segments.pop());
					let dir = rootDir;

					for (const segment of segments) {
						dir = await dir.getDirectoryHandle(segment, { create: true });
					}

					const writable = await (
						await dir.getFileHandle(fileName, { create: true })
					).createWritable();

					await writable.write(content);
					await writable.close();
				}
			},
			{ rootDirName: TEST_REPO_DIR_NAME, entries: Object.entries(files) }
		);
	}

	/**
	 * Read a file from the test repository.
	 * @param {string} filePath Path from the repository root.
	 * @returns {Promise<string | undefined>} Content, or `undefined` if there is no such file.
	 */
	async read(filePath) {
		return this.page.evaluate(
			async ({ rootDirName, segments }) => {
				try {
					const fileName = /** @type {string} */ (segments.pop());
					let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(rootDirName);

					for (const segment of segments) {
						dir = await dir.getDirectoryHandle(segment);
					}

					return await (await (await dir.getFileHandle(fileName)).getFile()).text();
				} catch {
					return undefined;
				}
			},
			{ rootDirName: TEST_REPO_DIR_NAME, segments: filePath.split('/') }
		);
	}

	/**
	 * Wait until a file has the given content.
	 * @param {string} filePath Path from the repository root.
	 * @param {string} content Expected content.
	 */
	async expectFile(filePath, content) {
		await expect.poll(() => this.read(filePath)).toBe(content);
	}

	/**
	 * Open a collection, then an entry of it, and wait for its editor.
	 * @param {string} collection Label of the collection.
	 * @param {string} title Title of the entry.
	 * @returns {Promise<Locator>} The content editor.
	 */
	async openEntry(collection, title) {
		const { page } = this;

		await page
			.getByRole('tree', { name: 'Collection List' })
			.getByRole('treeitem', { name: new RegExp(`^${collection}\\b`) })
			.click();
		await expect(
			page.getByRole('main', { name: new RegExp(`${collection}.*Collection`) })
		).toBeVisible();
		await page.getByRole('row', { name: new RegExp(`^${title}`) }).click();

		const editor = page.getByRole('group', { name: 'Content Editor' });

		await expect(editor.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(title);

		return editor;
	}

	/**
	 * Save the entry open in an editor, and wait for the editor to close.
	 * @param {Locator} editor Content editor.
	 */
	async save(editor) {
		await editor.getByRole('button', { name: 'Save' }).click();
		await expect(editor).toBeHidden();
	}

	/**
	 * Insert a component from the Insert menu of a field.
	 * @param {Locator} field Field.
	 * @param {string} label Label of the component.
	 */
	async insert(field, label) {
		await field.getByRole('button', { name: 'Insert' }).first().click();
		await this.page.getByRole('menuitem', { name: label }).click();
	}
}

/**
 * Get the Body field of an editor.
 * @param {Locator} editor Content editor.
 * @returns {Locator} Field.
 */
export const getBody = (editor) => editor.getByRole('group', { name: /Body.*Field/ });

/**
 * Put the caret at the end of a paragraph of the rich text editor, so that what is typed or
 * inserted comes after its text.
 * @param {Locator} target Element holding the text.
 */
export const moveCaretToEnd = async (target) => {
	await target.evaluate(async (element) => {
		/** @type {HTMLElement} */ (element).focus();
		window.getSelection()?.selectAllChildren(element);
		window.getSelection()?.collapseToEnd();
		document.dispatchEvent(new Event('selectionchange'));
		await new Promise((resolve) => {
			requestAnimationFrame(resolve);
		});
	});
};

/**
 * Type into the Text field of the component that was just inserted: its text can be a required
 * field, and the component can't be saved without it.
 * @param {Page} page Page.
 * @param {Locator} body Body field.
 * @param {string} text Text.
 * @param {number} [index] Position of the field among the Text fields of the body; the last one by
 * default.
 */
export const typeText = async (page, body, text, index = -1) => {
	const field = body.getByRole('textbox', { name: 'Text', exact: true }).nth(index);

	await field.scrollIntoViewIfNeeded();
	await field.click();
	await page.keyboard.type(text);
};

/**
 * Build a site with the files the CMS saved in place of its own, and give them back afterwards. The
 * output goes where `pnpm build` writes it, which git ignores.
 * @param {SiteKey} key Site.
 * @param {Record<string, string>} files New content keyed by path from the repository root.
 * @returns {{ read: (file: string) => string, exists: (file: string) => boolean }} Reads a file of the
 * output, relative to the site's output folder.
 */
export const buildWith = (key, files) => {
	const site = sites[key];
	const originals = Object.fromEntries(
		Object.keys(files).map((file) => [file, readFileSync(path.join(root, file), 'utf8')])
	);

	try {
		for (const [file, content] of Object.entries(files)) {
			writeFileSync(path.join(root, file), content);
		}

		rmSync(path.join(root, site.dir, outputDir(key)), { recursive: true, force: true });

		const { status, stdout, stderr } = spawnSync('pnpm', ['exec', ...site.build], {
			cwd: path.join(root, site.dir),
			encoding: 'utf8'
		});

		expect(status, `${stdout}\n${stderr}`).toBe(0);
	} finally {
		for (const [file, content] of Object.entries(originals)) {
			writeFileSync(path.join(root, file), content);
		}
	}

	return {
		read: (file) => readFileSync(path.join(root, site.dir, outputDir(key), file), 'utf8')
	};
};

/**
 * Get the output folder of a site's build.
 * @param {SiteKey} key Site.
 * @returns {string} Folder, relative to the site.
 */
const outputDir = (key) => ({ astro: 'dist', hugo: 'public', sveltekit: 'build' })[key];
