# Compatibility with 5.11

What a site written for Sveltia CMS 5.11 and Sveltia UI 0.104 keeps, what changes, and how it was
tested. The commits behind each point are in [changes.md](changes.md).

## What stays

- Config: `format: mdx`, the `.mdx` extension (the body of an `.mdx` file is MDX), and the `jsx`
  component option, with the same output as in 5.11. The existing MDX tests of both packages pass
  with only renamed imports.
- `jsx` components are offered and matched in any field, as in 5.11.
- The deprecated aliases `findMdxTokens`, `findMdxIssue`, `$createMdxNode`, `$isMdxNode` and
  `isEsm()` return what 5.11 did, including the token type `esm` in what `findMdxTokens()` returns.
- The `mdx` format of the Sveltia UI editor and the `mdx_issue.*` locale keys.
- A syntax warning does not disable Save, for MDX or any syntax: the value can still be saved and
  the text is kept as written. (This is 5.11's behaviour; the component says so in its comment.)

## What changes

- The CSS class `.mdx` is `.syntax-node`, and the Lexical node type `sui-mdx` is `sui-syntax`, with
  no alias. Hence a CMS commit that updates upstream's end-to-end selectors. A site's editor CSS on
  `.mdx` no longer matches. If that break is unwanted, MDX nodes could keep an `mdx` class too.
- The token type `esm` is `statement` (the deprecated `findMdxTokens()` still reports `esm`).
- A syntax node in an editor without a syntax no longer falls back to MDX.
- `findSyntaxTokens()` and `findSyntaxIssue()` require the syntax; the deprecated names default
  to MDX.
- Modules inside Sveltia UI moved (`markdown/mdx/` to `markdown/custom-syntax/` and
  `syntaxes/mdx/`, `transformers/mdx*.js` to `syntax-*.js`).
- `mdx_issue.unreadable` reads "The syntax on line {$line} can't be read." in English. Japanese
  still says MDX; other locales fall back.
- A new config warning, `config.syntax_ignored`, for `syntax` with `format: html`, or with
  `format: mdx` and a syntax other than `mdx`.
- Every tag component, `jsx` included, has the hidden field `__tag_source` (and `__tag_variant` with
  a variant), and an untouched component is no longer rewritten on save (next section).

## The save bug, on stock 5.11.0

Checked on the unmodified `@sveltia/cms@5.11.0` bundle from npm (the only 5.11.x published), with
the `test-repo` backend, a `.mdx` collection and two `jsx` components like the Astro site's.

On 5.11.0, **an editor component whose form has been drawn is written again from its field values
when the entry is saved, even if nobody touched it.** Only a paragraph was edited in this post:

```mdx
import Callout from '../../components/Callout.astro';

<Callout kind="warning" title="Order">

Text inside.

</Callout>

A paragraph after.
```

and the saved file has:

```diff
-<Callout kind="warning" title="Order">
+<Callout title="Order" kind="warning">
-A paragraph after.
+A paragraph after. (edited)
```

The props follow the order of the component's fields. An inline component does the same with
quotes: `<Badge label='draft' />` is saved as `<Badge label="draft" />`. Imports, `export` and
`{expressions}` are kept byte for byte. A component that is never drawn is kept as written: a
Callout nested in another is drawn only when it is scrolled on screen, and was not rewritten. So
it isn't "every component on every save", but any component the editor has shown, in a form the
CMS wouldn't write, changes in a file where only the prose was edited. With the Hugo syntax the
same code path turned `{{< youtube 0RKpf3rK57I >}}` into `"0RKpf3rK57I"` and dropped `/>`.

**On this branch**, untouched components are kept byte for byte. Every tag component has a hidden
field, `__tag_source`, with the tag as it was read. On save, the CMS writes the tag from the current
values and from the values read back from `__tag_source`; if the two give the same text, the
component wasn't edited and its source is written back as it was. An edited component is written
from its fields, as before. The Astro spec proves it on MDX: its `hello.mdx` has a Callout with
`kind` before `title` and a Badge in single quotes, and after an edit of the last paragraph the
whole file is compared, with only that paragraph changed; after the outer Callout is edited
through its form, only that tag changes.

No upstream issue exists for it (searched on 18 December 2026).

## Seen on stock 5.11 too, not changed here

After a component is inserted from the toolbar and text is typed in its Text field, the Body
toolbar stays disabled (its group is `inert`), even with the caret back in a paragraph, so a second
component can't be inserted until the entry is reopened. A component already in the file recovers
as soon as the caret is back in the body; only the one inserted in the same session leaves it
stuck. This is the same on unmodified 5.11.0, so it isn't caused by these changes, and it isn't
fixed here. The pointers are `editorStore.componentHasFocus` in the CMS and `onFocusIn` in Sveltia
UI's `lexical-root.svelte`. The specs of this repository insert before they type.

## Test results

What was run, on the commits pinned here (Sveltia UI `0d59518`, Sveltia CMS `06d6210fc`):

- Sveltia UI, text-editor unit tests: 1,433 pass (1,407 before the changes, plus the new ones),
  with the existing MDX tests unchanged apart from imports.
- Sveltia CMS, unit tests of the rich-text, api, config, file and rich-text component folders:
  4,045 pass. Coverage is 100% on the changed files, as the CMS enforces.
- Sveltia CMS, Chromium component tests of the rich text folder: 160 pass (160 before).
- Sveltia CMS, end to end: upstream's three MDX specs (`jsx-components`, `mdx`,
  `rich-text-options`, 59 tests) and the new `editor-syntax.e2e.js` (11), 70 of 70, three full runs
  in a row.
- `svelte-check` is clean in both packages; the CMS's other `pnpm check` scripts (without the audit, which needs
  the network) pass.
- `pnpm check:types` in the CMS passes against a build of Sveltia UI that has the new types (see
  [open-questions.md](open-questions.md), item 9).

The unit and component counts are from the last run that changed code (`b754968b6` only adds a
type check, nothing that runs, and `06d6210fc` only corrects its comment).

### The CMS end-to-end spec

`e2e/specs/fields/editor-syntax.e2e.js` registers a small shortcode syntax from the spec and reads
back what Save wrote:

1. A field with `syntax:` (4 tests): a statement, shortcodes in a link and an image, an unknown
   shortcode in prose and two components are locked or shown as forms, and an edit changes only
   its line; `{{< a >}}` typed as text is saved escaped; an unclosed `{{% note %}}` warns in the
   `%` form, and a closing tag alone "has no opening tag".
2. Tag components (5): editing through a form changes only that tag and keeps its variant;
   Insert writes a positional parameter and the default variant; a note in a note is two forms;
   inserting a note adds a statement through `onInsertComponent`, and one undo removes both.
3. Which components are offered where (1): the shortcode field offers its components and the `jsx`
   one; an MDX field and a plain Markdown field offer only the `jsx` one, as in 5.11.
4. `extensions` (1): a `.sc` file in a collection with no `syntax` gets the syntax.

### This repository's `pnpm test`

17 tests, Playwright and Chromium, each spec a series of steps on one test repository, and each
ending with a build of the site from the saved files. The whole saved file is compared each time,
so "only this changed" means byte for byte.

| Spec                          | Site                                                 | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/hugo.spec.js` (5)      | Hugo, `syntax: hugo`                                 | Escaped and `param` shortcodes are locked, a `ref` link is a link, a note and a figure are forms, an edit saves only itself; a note's title edited in its form changes only its tag; columns in columns, a note in a column and `details` in `details` open as components, and an inserted Note is `{{% note title="Fresh" %}}{{% /note %}}`; an unclosed note warns and the file is untouched; Hugo builds the saved posts                                                                                   |
| `tests/sveltekit.spec.js` (6) | SvelteKit with mdsvex, `.svx` by `extensions`        | The `<script>`, `{#if}`, `{:else}`, `{#each}`, `{@html}` and `{expr}` are locked and the Callout is a form, with an edit saved byte for byte; a Callout's title edited in its form changes only its tag; inserting a Callout into a post without a script adds `<script>` with the import, and into a post with one adds the import to it, with the block's own indent, once; an unclosed `{#if}` warns with its line; the site prerenders the saved posts                                                    |
| `tests/astro.spec.js` (6)     | Astro with MDX, `.mdx` by extension, no `syntax` set | `import`, `export`, `{1 + 1}` and `{year}` are locked, two nested Callouts and a Badge are forms, and an edit of the last paragraph leaves both Callouts (one with `kind` before `title`) and the single-quoted Badge byte for byte; editing the outer Callout changes only its tag; inserting a Badge and a Callout into a post without imports adds both `import` lines once, and into a post with one adds only the missing one; an unclosed `<Callout>` warns with its line; Astro builds the saved posts |

Results: 17 of 17, three runs in a row when the SvelteKit and Astro specs were added. After the CMS
submodule was updated to `b754968b6`, the first run had one failure, in the SvelteKit step that
inserts a Callout into a post with a script (the editor stayed open after Save), and the next two
runs passed 17 of 17. It looks like timing around a required `children` field after Insert (see
the fragile list in `CLAUDE.md`); it did not happen in the earlier runs. One more run on the same
commits passed 17 of 17 in 13.8 s, so the failure was most likely load during the rebuild. After the
update to `06d6210fc`: 17 of 17 in 14.6 s, on the first run.

## Cost

- Bundle: +8.3 KB raw (+0.3%), +2.3 KB gzip.
- Tokenizer speed: equal to 5.11 after a fix for a loop found in review, within the noise of the
  benchmark (identical tokens, a 285 KB MDX-heavy and a 205 KB prose-only text).
