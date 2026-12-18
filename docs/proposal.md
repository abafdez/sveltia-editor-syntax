# Proposal: editor syntaxes

A draft of the API as it would ship. The maintainer is free to rename anything. Names to decide are
listed in [open-questions.md](open-questions.md).

## The idea

One object describes a syntax. The editor finds its tokens, locks what it does not understand,
keeps it as written, warns about unclosed tags and turns tags into editor components. MDX is the
built-in syntax; a site registers others.

## The syntax object (Sveltia UI, `TextEditorSyntax`)

- `startCharacters`: characters a token can start with, such as `<{`.
- `readToken(text, index, { isBlockStart })`: returns a token, `null` if there is none here, or
  `undefined` if the syntax cannot be read (rich text mode is then off, as for broken MDX).
- Token types: `statement` (block level, its own paragraph, hidden in the preview, target of
  `onInsertComponent`), `expression` (inline, shown as code), `comment` (hidden) and `tag` (paired;
  has a `name`, a `kind` of `open`, `close` or `self-closing`, and an optional `variant`, such as
  Hugo's `<` or `%`).
- `escapeCharacters`: characters escaped with a backslash in prose. `needsEscape(text)` and
  `escape(markdown, node)` cover what a backslash cannot (Hugo writes `{&#123;<`).
- `hasHtml` (default `true`), `isStatement(source)`, `formatTag(name, kind, variant)` for warnings,
  `allowSplitTags` (a Hugo pair can span paragraphs, a JSX one cannot), `readsLinkDestinations`
  (the syntax can appear in a link destination), `label` for messages.
- `tags`, for editor components: `read(source)` returns `{ name, kind, attributes, variant?,
content? }` or `undefined`; `write({ name, attributes, children?, inline?, variant? })` returns
  the source; `escapeContent` and `unescapeContent` are optional. A positional parameter is the
  attribute `'0'`, `'1'`; an attribute without a value is `true`.

## Exports of Sveltia UI

New: `findSyntaxTokens(markdown, syntax)`, `findSyntaxIssue(value, syntax)`, `$createSyntaxNode`,
`$isSyntaxNode`, `mdxSyntax`, `parseLiteral` and the `TextEditorSyntax*` types. The editor takes a
`syntax` option with `format: 'markdown'`; `format: 'mdx'` means `mdxSyntax`.

Deprecated aliases, returning what 5.11 did: `findMdxTokens`, `findMdxIssue`, `$createMdxNode`,
`$isMdxNode` and the node's `isEsm()`.

## Sveltia CMS

- `CMS.registerEditorSyntax(name, syntax)`: validated like `registerCustomFormat()`. The name `mdx`
  is reserved for the built-in syntax. An optional `extensions` list makes files with those
  extensions use the syntax when the collection sets no `syntax` or `format`.
- `onInsertComponent({ component, statements })`: returns the new source of the first statement
  block (or a new one) when a component is inserted. MDX adds its `import` this way; mdsvex a
  `<script>`.
- The RichText option `syntax: <name>`, also in `field_defaults.richtext`. `getFieldSyntax()` picks
  the syntax in this order: `format: html` gives none; `format: mdx` gives MDX (so a `syntax` next to
  it is ignored); a `syntax` name gives that syntax; any other `format` gives none; otherwise the
  body field of a file gets MDX for `.mdx`, or the syntax whose `extensions` has the file's
  extension. `syntax` with `format: html` or `mdx` is ignored with a config warning; an unknown name
  is logged and the field is plain Markdown.
- Editor components as tags of any syntax: `tag: { syntax, name, inline, variant }`, replacing the
  hand-written `pattern`, `fromBlock` and `toBlock`. Each field is an attribute; `position: N` makes
  it a positional parameter; a `children` field is the content. A tag component is only offered in
  fields of its syntax and can hold itself. `variant` is the bracket form: a tag read from a file
  keeps its own, a new one takes the component's.
- `jsx: { name, import, inline }` stays as the MDX shorthand, offered in any field as in 5.11.
- Every tag component gets the hidden fields `__tag_source` (the tag as read) and, with a variant,
  `__tag_variant`.

## A bug found in 5.11, and its fix

Seen through the Hugo syntax, on the code path that 5.11's `jsx` components use; not yet reproduced
on an unmodified 5.11 site with MDX.

A component was rewritten from its field values on every save. Whatever the writer does differently
from the author (quotes, a positional value, `/>`, spacing) changed in files where nobody had edited
the component. With Hugo, `youtube 0RKpf3rK57I` was saved as `"0RKpf3rK57I"` and `/>` was dropped.
It is the code path of 5.11's `jsx` components too.

The fix, in the CMS commit "Write the tag of an editor component back as it was read unless its
values change": the hidden field `__tag_source` keeps the tag as read, and it is written back as it
was unless a value changed. MDX output can only change by keeping more of the source.
