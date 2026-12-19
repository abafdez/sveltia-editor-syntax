# Writing and registering a syntax

A syntax is one object. `syntaxes/hugo.js` is the worked example: it reads Hugo shortcodes and
starts with a header that explains the shape. The full API is in [proposal.md](proposal.md).

## The two parts

- The tokenizer part: `startCharacters` and `readToken()`. It tells the editor where a token starts
  and ends, so the editor can lock what it does not understand, keep it as written and warn about a
  tag that is not closed.
- The tag part: `tags.read()` and `tags.write()`. It turns the source of a tag into the attributes
  of a component form and back. Positional parameters are the attributes `'0'`, `'1'`.

## Registering it

The Hugo site's admin script, `sites/hugo/static/admin/admin.js`, does this:

1. Loads the syntax and registers it before `CMS.init()`, with the names of the paired shortcodes
   (the editor cannot see Hugo's templates, so the site says which names come in pairs):
   `CMS.registerEditorSyntax('hugo', createHugoSyntax({ paired: [...] }))`.
2. Registers each component with `CMS.registerEditorComponent()` and
   `tag: { syntax: 'hugo', name: 'note', variant: '%' }`. Fields are attributes, and a `children`
   field is the content between the tags.
3. For a positional parameter, a field has `position: 0`. For Hugo's two bracket forms, `variant`
   is the default for a new tag (`%` renders the content as Markdown); a tag read from a file keeps
   its own.
4. A `toPreview` is optional. Without one, a paired tag previews as code around its content.
5. In the collection config, the field says `syntax: hugo`.

A component can hold itself: `details` inside `details` opens as two forms.

## Adding to the statements: `onInsertComponent`

A component can need something at the top of the file, like the `import` of an MDX component. The
CMS does that for `jsx` components with their `import` option. For any other syntax, the syntax
has an `onInsertComponent({ component, statements })` function, which the CMS calls when a
component is inserted. `statements` is the source of each block of statements at the top level of
the field. It returns the new source of the first block, or `undefined` to change nothing. With no
block, what it returns becomes a new block at the top. A component inserted at the top level and
its statement are undone in one step.

The SvelteKit site's admin script, `sites/sveltekit-mdsvex/static/admin/admin.js`, adds the
`import` of its Callout to the post's `<script>`. Shortened:

```js
const CALLOUT_IMPORT = "import Callout from '#lib/Callout.svelte';";

const addCalloutImport = ({ component, statements }) => {
	if (
		component.tag?.name !== 'Callout' ||
		statements.some((source) => /\bCallout\b/.test(source))
	) {
		return undefined; // another component, or a block already names it
	}

	if (!statements.length) {
		return `<script>\n\t${CALLOUT_IMPORT}\n</script>`; // a new block at the top
	}

	const [first] = statements;
	const opening = /^<script(?:\s[^>]*)?>/.exec(first)?.[0];

	if (!opening || /\bmodule\b/.test(opening)) {
		return undefined; // a <style> or a module script comes first
	}

	const indent = /^\n([ \t]+)/.exec(first.slice(opening.length))?.[1] ?? '\t';

	return `${opening}\n${indent}${CALLOUT_IMPORT}${first.slice(opening.length)}`;
};

CMS.registerEditorSyntax('mdsvex', {
	...createMdsvexSyntax(),
	onInsertComponent: addCalloutImport
});
```

What it does:

- A post without a `<script>` or `<style>` gets a new block at the top:
  `<script>`, the import on a line of its own indented with a tab, `</script>`.
- A post whose first block is a `<script>` (with or without attributes like `lang="ts"`) gets the
  import as the first line inside it, with the indent of the line after the opening tag.
- A post whose blocks already name `Callout` anywhere is left as it is, so the import is added once.
- A post whose first block is a `<style>` or a `<script module>` (or `context="module"`) is left
  without the import. The function can only replace the first block, so it can't reach a `<script>`
  further down. This is [open question 4](open-questions.md).

`tests/sveltekit.spec.js` checks the first two cases and that the import is added once.

## What the token types do

- `statement`: block level, in its own paragraph, hidden in the preview. `onInsertComponent`
  can replace the first one, or add one (MDX `import` and `export`, mdsvex `<script>`).
- `expression`: inline, shown as code in the preview (Hugo's escaped shortcode is one).
- `comment`: hidden in the preview.
- `tag`: has a `name` and a `kind` (`open`, `close`, `self-closing`) and optionally a `variant`.
  Pairs are checked (an unclosed or unopened tag gives a warning), and a tag with a component
  becomes a form.

## Limits

- A syntax adds islands to Markdown; it cannot change the Markdown dialect.
- Fenced code blocks and inline code stay code: nothing inside them is read as syntax.
- Escaping is the syntax's job (`escapeCharacters`, `needsEscape`, `escape`). A backslash does not
  stop Hugo's lexer, so Hugo writes `{&#123;<`.
