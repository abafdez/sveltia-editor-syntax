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

## What the token types do

- `statement`: block level, in its own paragraph, hidden in the preview. `onInsertComponent`
  edits the first one (MDX `import` and `export`, mdsvex `<script>`).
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
