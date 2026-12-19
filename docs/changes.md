# What changed, commit by commit

This page walks through every commit on the two forks, in the order a reviewer would read them,
and then the commits of this repository. It is meant for two readers: the maintainer, who knows the
5.11 MDX code and wants to see what moved, what is new and what to look at closely; and anyone who
wants to see, in one place, everything this proposal changes.

The API itself is described in [proposal.md](proposal.md), what it means for sites on 5.11 in
[compatibility.md](compatibility.md), and what is still to decide in
[open-questions.md](open-questions.md).

## Summary

| Repository  | Range                                                     | Commits | Files | Lines          |
| ----------- | --------------------------------------------------------- | ------- | ----- | -------------- |
| Sveltia UI  | `48e84b3` (0.104.0) to `0d59518`                          | 17      | 55    | +2,931, -874   |
| Sveltia CMS | `e7e2183d7` (upstream `main` after 5.11.0) to `06d6210fc` | 21      | 86    | +4,602, -2,006 |

Both are on the branch `feat/editor-syntax` of a fork, pinned here as the submodules
`packages/sveltia-ui` and `packages/sveltia-cms`. Every commit does one thing, and every move of a
file is a commit of its own, without changes in behaviour, so `git show -M` of that commit shows it as a rename. Unit tests are in the same commit as the code
they test, apart from `83fc87727`, which adds the tests for branches no test reached, and the
end-to-end spec, `f5646d5bb`.

To see it yourself, from the root of this repository:

```sh
git -C packages/sveltia-ui log --reverse --oneline 48e84b3..HEAD
git -C packages/sveltia-ui diff -M --stat 48e84b3 HEAD
git -C packages/sveltia-cms log --reverse --oneline e7e2183d7..HEAD
git -C packages/sveltia-cms diff -M --stat e7e2183d7 HEAD

# One commit, with renames detected and moved lines shown apart from changed ones
git -C packages/sveltia-ui show -M --color-moved=zebra 5bff3c2
```

In the tables below, Sveltia UI paths are relative to
`packages/sveltia-ui/src/lib/components/text-editor/`, and Sveltia CMS paths to
`packages/sveltia-cms/src/lib/services/contents/fields/rich-text/` unless they start with `src/`
or `e2e/`.

### What to read first

1. Sveltia UI [`syntaxes/mdx/index.js`](../packages/sveltia-ui/src/lib/components/text-editor/syntaxes/mdx/index.js):
   MDX as one object, `mdxSyntax`. Everything in it was in 5.11 already, under other names.
2. Sveltia UI `TextEditorSyntax` in `packages/sveltia-ui/src/lib/typedefs.js`: the shape every
   syntax has.
3. Sveltia UI `core.js` and `config.js` in commits `f80aa23` and `95d8484`: where `format === 'mdx'`
   became "a syntax is set".
4. Sveltia CMS [`syntax.js`](../packages/sveltia-cms/src/lib/services/contents/fields/rich-text/syntax.js),
   `getFieldSyntax()`: which field gets which syntax.
5. Sveltia CMS `components/tag-components.js`, `tag-element.js` and `tag-definition.js`: the 5.11
   `jsx*.js` modules, now for the tags of any syntax.
6. Sveltia CMS commit `b9c35b788`: the fix of the save bug.

The moves (Sveltia UI `5bff3c2`, `bbe0368`, `c84c411`; Sveltia CMS `c77f91e61`, `a38e999ce`) can be
skimmed with `--stat`. Sveltia UI `78917ae` and `3373b58` rename identifiers and arguments, and are
worth reading line by line.

### How the pieces connect

1. The CMS picks the syntax of a field: `getFieldSyntax()` gives MDX for `format: mdx` or the body
   of an `.mdx` file, a registered syntax for `syntax: <name>` or for the body of a file with one
   of its `extensions`, and none otherwise.
2. The rich text editor of the CMS passes it to the Sveltia UI text editor as the `syntax` option,
   with `format: markdown`, MDX included: for MDX the CMS passes `mdxEditorSyntax`, Sveltia UI's
   `mdxSyntax` with what only the CMS does for MDX. In Sveltia UI, `format: mdx` still means
   `mdxSyntax`, for other users of the editor.
3. Sveltia UI finds the tokens with the syntax's `readToken()` (`findSyntaxTokens()`), masks them
   from the Markdown import, turns each into a locked `SyntaxNode` that is exported as written,
   escapes prose that would be read as syntax, and checks tag pairs (`findSyntaxIssue()`).
4. Editor components written as tags are matched in the source with the same tokens, so nesting
   works for any syntax, and read and written with the syntax's `tags.read()` and `tags.write()`.
5. The CMS shows a warning about unclosed tags, a preview with tokens as code, and calls the
   syntax's `onInsertComponent()` when a component is inserted (MDX adds its `import` this way).

## Sveltia UI

### 1. The seam: tokens through a syntax object

The tokenizer, masking and tag check of 5.11 were already generic, apart from the MDX token reader
in the loop. These four commits pass that reader in as an object, before anything is moved or
renamed, so the change in behaviour can be reviewed on its own.

| Commit    | Subject                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `2f0af17` | Read the MDX syntax through a syntax object, and call the `import` and `export` token type `statement`                                           |
| `f80aa23` | Carry the syntax in the transformers of the `mdx` format instead of checking for MDX                                                             |
| `95d8484` | Add the `syntax` option to the text editor, to keep the syntax of a template language intact like MDX                                            |
| `f1c57b5` | Export `findSyntaxTokens`, `findSyntaxIssue`, `$createSyntaxNode`, `$isSyntaxNode` and `mdxSyntax`, and keep the MDX names as deprecated aliases |

- `2f0af17`: `readToken()`, `ESM_START_REGEX` and the start characters `<{` leave the loop of
  `conversion/markdown/mdx/tokens.js` for a new `mdx/syntax.js`; the loop calls
  `syntax.readToken(text, index, { isBlockStart })`. The token type `esm` becomes `statement`,
  because mdsvex's `<script>` or Liquid's `{% liquid %}` are statements too. The token, the
  issue and the syntax get types in `typedefs.js` (`TextEditorSyntaxToken`, `TextEditorSyntax`).
- `f80aa23`: `core.js` stops asking `format === 'mdx'`. It asks whether a syntax is set: the
  locked node, the source matching of components, the shortcuts and the editing rules are switched
  on by it. The node's transformer is made for a syntax (`createSyntaxTransformer`), and the
  editor's config carries `syntax`.
- `95d8484`: the `syntax` option of `<TextEditor>` (`text-editor.svelte`, `config.js`).
  `getSyntax(format, syntax)` gives `mdxSyntax` for `format: 'mdx'`, the given syntax for
  `format: 'markdown'`, and none for any other format. Escaping becomes the syntax's:
  `escapeCharacters` are escaped with a backslash, `needsEscape()` and `escape()` do the rest. The
  first tests of a syntax that isn't MDX are here, `conversion/syntax.test.js`.
- `f1c57b5`: the new public names, with `findMdxTokens`, `findMdxIssue`, `$createMdxNode` and
  `$isMdxNode` kept as deprecated aliases. Adds the fixture syntax of the tests,
  `src/lib/test-utils/liquid-syntax.js` (a small syntax like Liquid, with tags that come with an `end` tag),
  which gets locking, round trip, nesting, escaping and the issue check through the same code as
  MDX.

**Look at**: the loop in `tokens.js` (what is generic and what the syntax decides), `getSyntax()`
in `config.js`, and that every `format === 'mdx'` in `core.js` became a check on `syntax`.

### 2. The moves

Files move out of `mdx` folders and names, so that nothing generic is named after MDX, and MDX's
own parts go into `syntaxes/mdx/`.

| Commit    | Subject                                                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `5bff3c2` | Move the modules that find, mask and check syntax out of the `mdx` folder, and the MDX reader into `syntaxes/mdx`                      |
| `bbe0368` | Move the syntax node, the editor component matching and the editing rules out of the `mdx` modules                                     |
| `c84c411` | Move the escaping that is MDX-specific into `syntaxes/mdx`, and keep the rest as the escaping of any syntax                            |
| `78917ae` | Rename the identifiers of the syntax node, masking and editing from MDX to syntax, and keep the MDX names as aliases in `syntaxes/mdx` |
| `3373b58` | Build `mdxSyntax` once in `syntaxes/mdx`, take the syntax as a required argument in the generic modules, and move the MDX tests there  |

| 5.11                                                                              | Now                                                                                    |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `conversion/markdown/mdx/` (`tokens`, `mask`, `issues`, `source`, `source-lines`) | `conversion/markdown/custom-syntax/`                                                   |
| `conversion/markdown/mdx/javascript.js` (the JS scanner)                          | `syntaxes/mdx/javascript.js`                                                           |
| `conversion/transformers/mdx.js` (`MdxNode`)                                      | `conversion/transformers/syntax-node.js` (`SyntaxNode`)                                |
| `conversion/transformers/mdx-components.js` (`matchMdxSource`)                    | `conversion/transformers/syntax-components.js` (`matchSyntaxSource`)                   |
| `conversion/transformers/mdx-escape.js`                                           | `conversion/transformers/syntax-escape.js`, and MDX's part in `syntaxes/mdx/escape.js` |
| `editing/mdx.js`                                                                  | `editing/syntax.js`                                                                    |
| `conversion/mdx.test.js`, `conversion/mdx-random.test.js`                         | `syntaxes/mdx/conversion.test.js`, `syntaxes/mdx/random.test.js`                       |
| `src/lib/test-utils/mdx.js`, `mdx-component.js`                                   | `syntaxes/mdx/test-utils.js`, `src/lib/test-utils/editor-component.js`                 |

- `5bff3c2` and `bbe0368` are moves with the import paths updated (`transformers/mdx.js` to
  `syntax-node.js` is a rename with no change at all).
- `c84c411` splits a file: the escaping plumbing stays generic, the `{`, `}`, `<` and
  `import`/`export` rules of MDX move to `syntaxes/mdx/escape.js`. `--color-moved` shows the moved
  half.
- `78917ae` renames identifiers only (`MdxNode` to `SyntaxNode`, `$isMdxNode` to `$isSyntaxNode`,
  the mask and editing functions), with the MDX names kept in `syntaxes/mdx/deprecated.js`. It
  also renames the CSS class `.mdx` of the locked node to `.syntax-node` and the Lexical node type
  `sui-mdx` to `sui-syntax`, with no alias: the one deliberate break, see
  [compatibility.md](compatibility.md).
- `3373b58`: `mdxSyntax` is built in one place, `syntaxes/mdx/index.js`. The generic modules no
  longer default to MDX: `findSyntaxTokens()` and `findSyntaxIssue()` require the syntax, and only
  the deprecated aliases default to MDX.

**Look at**: `git show -M --stat` for each. Only `78917ae` and `3373b58` need reading line by line,
and they change names and arguments, not behaviour.

### 3. Tags in the syntax

In 5.11 the CMS read and wrote the JSX of editor components itself (`jsx-attributes.js`,
`jsx-literals.js`, `jsx-text.js`). Here reading and writing a tag is part of the syntax, so the
CMS can do the same for any syntax.

| Commit    | Subject                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `eb3b5e7` | Add `tags` to the syntax, to read and write the tags that editor components are made of, with MDX's JSX attributes and literals |
| `147ed25` | Give `formatTag` the variant of the tag, so a syntax can show the form it was written in                                        |
| `a6a6b4f` | Export `parseLiteral()`, so a syntax can read the literal values of its tags like MDX does                                      |

- `eb3b5e7`: `TextEditorSyntaxTags` with `read(source)` (to `{ name, kind, attributes, variant?,
content? }`, or `undefined` if any attribute can't be edited as a value) and `write({ name,
attributes, children?, inline?, variant? })`, plus the optional `escapeContent()` and
  `unescapeContent()`. MDX's are in `syntaxes/mdx/tags.js`, `attributes.js`, `literals.js`,
  `text.js` and `token.js`, ported from the CMS's `jsx-*.js` with their tests. A positional
  parameter is the attribute `'0'`, `'1'`; an attribute without a value is `true`.
- `147ed25`: a token can have a `variant` (Hugo's `<` and `%`), which the issue check passes to
  `formatTag(name, kind, variant)`, so the warning says `{{% note %}}`, not `{{< note >}}`.
- `a6a6b4f`: `parseLiteral()` is exported, for syntaxes written as packages and for the CMS's MDX
  preview, which had a copy.

**Look at**: `syntaxes/mdx/tags.js` against the CMS's 5.11 `jsx-attributes.js`: the same reader
and writer, behind the new interface.

### 4. Fixes from review

| Commit    | Subject                                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `c5a7f35` | Build the characters the tokenizer scans for once, not for every character of the text                                                  |
| `07341f7` | Give the deprecated `findMdxTokens()` the `esm` type of statements back, as it was before the syntax was a parameter                    |
| `daf2e4f` | Add `readsLinkDestinations` to the syntax, so tokens in the destination of a link or an image are read and kept as written              |
| `c7c36d1` | Keep a link whose destination has syntax from being unwrapped as an unsafe URL because of what is in the syntax                         |
| `0d59518` | Type the arrays and objects in the value of a syntax attribute as `unknown`, since the type alias of a `@typedef` can’t refer to itself |

- `c5a7f35`: the generic tokenizer was 10 to 30% slower than 5.11's because the scan string was
  built for every character; built once per call, the difference is within noise.
- `07341f7`: the deprecated `findMdxTokens()` returned `statement` where 5.11 returned `esm`. It
  maps it back, and its test now holds 5.11's own expectations.
- `daf2e4f`: a Hugo shortcode in a link, `[the guide]({{< ref "guide.md" >}})`, was skipped as a
  link destination and then saved escaped. With `readsLinkDestinations: true`, tokens are read in
  the destination of a link or an image, and the link is kept as written. MDX doesn't opt in, so
  it is unchanged. Tests: `conversion/link-destinations.test.js`, 20 cases (23 with those of
  `c7c36d1`).
- `c7c36d1`: the editor unwraps a link whose URL looks like a script scheme; it now checks the URL
  with the tokens replaced by a letter, so `{{< ref "a&b" >}}` is kept and `javascript:{{ b }}` is
  still unwrapped.
- `0d59518`: `svelte-check` reported the recursive `TextEditorSyntaxValue` typedef as circular;
  nested values are typed `unknown`. No change at run time.

## Sveltia CMS

### 1. The new names

| Commit      | Subject                                                               |
| ----------- | --------------------------------------------------------------------- |
| `da6ae99d9` | Use the syntax API of Sveltia UI in place of the deprecated MDX names |

Imports only: `findSyntaxTokens(value, mdxSyntax)` where 5.11 called `findMdxTokens(value)`, and
so on. Needs a Sveltia UI release with the new names (see the order in
[open-questions.md](open-questions.md)).

### 2. Registration: `CMS.registerEditorSyntax()`

| Commit      | Subject                                                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `250f2b6fd` | Add `CMS.registerEditorSyntax()` to register a syntax for the rich text editor to keep intact                                     |
| `5222fdd73` | Accept `readsLinkDestinations` in a syntax registered with `CMS.registerEditorSyntax()`                                           |
| `2f7f286b1` | Add `extensions` to the syntax, so the body of a file with one of them gets it, and the file counts as Markdown with front matter |

- `250f2b6fd`: `src/lib/services/api/methods/register-editor-syntax.js`, validated the way
  `registerCustomFormat()` validates its arguments (a `TypeError` for a wrong member, an `Error`
  for the reserved name `mdx`), stored in `customEditorSyntaxRegistry` (`registries.js`), exposed
  in `api/index.js`. The public `EditorSyntax` types are in `src/lib/types/public.js`.
- `5222fdd73`: one more member to validate and type.
- `2f7f286b1`: `extensions: ['svx']` makes the body of a `.svx` file use the syntax when the
  field has no `format` or `syntax`, and makes the file count as Markdown with front matter.
  `src/lib/services/contents/file/extensions.js` (`getMarkdownExtensions()`,
  `isMarkdownExtension()`, `findSyntaxByExtension()`) reads the registry when called, and is used
  by `detectFileFormat()` (`file/config.js`), the config parser's format check
  (`config/parser/collections/format.js`) and the `index_file` normalization
  (`collection/nested/index.js`). A syntax with `extensions` registered after the configuration is
  parsed clears the cache of parsed collections, so the next read detects the format again.

**Look at**: the validation in `register-editor-syntax.js`, and the comments on timing there and in
`file/extensions.js`: the registry is read each time it is needed, and a syntax with `extensions`
clears the cache of parsed collections.

### 3. The `syntax` option, the warning and the preview

| Commit      | Subject                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| `c77f91e61` | Rename the modules of the rich text field that tell MDX apart to `syntax`, and its warning                  |
| `401fd245c` | Add the `syntax` option to the RichText field, to use a syntax registered with `CMS.registerEditorSyntax()` |

- `c77f91e61` is a move: `mdx.js` to `syntax.js`, and
  `src/lib/components/contents/details/fields/rich-text/mdx-warning.svelte` to
  `syntax-warning.svelte` next to it, with their tests.
- `401fd245c`: `isMdxField()` becomes `getFieldSyntax()`, which returns a syntax object instead of
  a boolean, in this order: `format: html` gives none; `format: mdx` gives MDX (a `syntax` next to
  it is ignored); `syntax: <name>` gives that syntax (an unknown name is logged once and the field
  is plain Markdown); any other `format` gives none; the body of an `.mdx` file gives MDX. The
  option can also be set in `field_defaults.richtext`. The config parser warns about `syntax` with
  `format: html`, or with `format: mdx` and another syntax (`config.syntax_ignored`, in the English
  locales and Japanese). The
  warning component takes the syntax and names the tag in its form. `previews/custom-syntax.js` is
  the preview of any syntax (expressions and tags as inline code, statements and comments hidden);
  the MDX preview keeps only what is MDX's. `mdx_issue.unreadable` no longer says MDX in English.

**Look at**: `getFieldSyntax()` in `syntax.js` and its tests, and `rich-text-editor.svelte`, where
`isMdx` became `syntax` and `format={isMdx ? 'mdx' : format}` became `{format} {syntax}`.

### 4. Editor components as tags of any syntax

| Commit      | Subject                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| `a38e999ce` | Rename the modules of the editor components written as tags, and move the MDX-only ones into `syntaxes/mdx` |
| `a72d41a33` | Read and write the tags of editor components with the `tags` of the syntax                                  |
| `c72fa8415` | Move what only MDX needs of the rich text editor into the built-in MDX syntax                               |
| `8541b14f2` | Let editor components be written as tags of any registered syntax, with the `tag` option                    |
| `0b67cfc89` | Offer and match the editor components with the `jsx` option in the fields of any syntax, as before          |
| `9a935b1a4` | Document the `variant` that `formatTag` of an editor syntax is given, with the token's own                  |
| `797dc0b7f` | Read the literals of the MDX preview with `parseLiteral()` of Sveltia UI, in place of a copy                |

| 5.11                                          | Now                                                        |
| --------------------------------------------- | ---------------------------------------------------------- |
| `components/jsx.js` (matching, depth pairing) | `components/tag-components.js`                             |
| `components/jsx-element.js`                   | `components/tag-element.js`                                |
| `components/jsx-definition.js`                | `components/tag-definition.js`                             |
| `components/jsx-attributes.js`                | `components/tag-attributes.js` (fields to attributes only) |
| `components/jsx-text.js`                      | Sveltia UI `syntaxes/mdx/text.js`                          |
| `components/jsx-literals.js`                  | Sveltia UI `syntaxes/mdx/literals.js` (`parseLiteral()`)   |
| `components/jsx-import.js`                    | `syntaxes/mdx/import.js`                                   |
| `components/image-mdx.js`                     | `syntaxes/mdx/image.js`                                    |
| `previews/mdx.js`                             | `syntaxes/mdx/preview.js`                                  |

- `a38e999ce` is the move, with identifiers renamed (`jsx` to `tag`).
- `a72d41a33`: the element reads and writes through `syntax.tags`, so what was JSX-specific in
  `jsx-attributes.js` and `jsx-text.js` is gone from the CMS (it is in Sveltia UI since `eb3b5e7`).
  What stays is the mapping of fields to attributes. `jsx-literals.js` moves to
  `syntaxes/mdx/literals.js`, for the MDX preview, until `797dc0b7f` removes it.
- `c72fa8415`: `syntaxes/mdx/index.js` exports `mdxEditorSyntax`: Sveltia UI's `mdxSyntax` plus
  what only the CMS does for MDX (the preview, the built-in image component written as MDX, the
  `import` on insert), typed `CmsEditorSyntax` in `src/lib/types/private.js`. Generic code calls
  `syntax.convertToMarkdown`, `syntax.convertImage` and `syntax.onInsertComponent` if the syntax
  has them, and no longer tests for MDX.
- `8541b14f2`: the `tag: { syntax, name, inline, variant }` option of
  `CMS.registerEditorComponent()`. A field is an attribute of the same name, or the positional
  parameter its `position` gives; `children` is the content. The `jsx` option is the same as `tag`
  with `syntax: 'mdx'` (`getTagOptions()`), plus its `import`. A `tag` component is offered only in
  fields of its syntax (`supportsSyntax()` in `components/utils.js`). The `variant` is kept in a
  hidden `__tag_variant` field: a tag read from a file keeps its own, a new one takes the
  component's. Matching and depth pairing are the 5.11 code, so a component can hold itself in any
  syntax. Fixture: `src/lib/test/shortcode-syntax.js`, a small Hugo-like syntax.
- `0b67cfc89` undoes a limit `8541b14f2` added: `jsx` components are offered and matched in any
  field again, as in 5.11. (It could be folded into `8541b14f2` before a pull request.)
- `9a935b1a4` (types and a test) and `797dc0b7f` (a copy of the literal reader removed, 209 lines)
  are small.

**Look at**: `tag-components.js` and `tag-element.js` against 5.11's `jsx.js` and `jsx-element.js`:
the matching and the depth pairing are 5.11's, with the syntax passed in, and reading and writing
moved behind `syntax.tags`. Over the whole range the files changed too much for the default rename
detection, so lower its threshold:

```sh
git -C packages/sveltia-cms diff -M30% e7e2183d7 HEAD -- \
  src/lib/services/contents/fields/rich-text/components/{jsx,tag-components,jsx-element,tag-element}.js
```

### 5. The save bug

| Commit      | Subject                                                                           |
| ----------- | --------------------------------------------------------------------------------- |
| `b9c35b788` | Write the tag of an editor component back as it was read unless its values change |

On 5.11.0, an editor component whose form has been drawn is written again from its field values
when the entry is saved, even if nobody touched it: `<Callout kind="warning" title="Order">` comes
back as `<Callout title="Order" kind="warning">`, and `<Badge label='draft' />` as
`<Badge label="draft" />`. This was confirmed on the unmodified 5.11.0 bundle from npm.

The fix: every tag component gets a hidden field, `__tag_source`, with the tag as it was read
(`SOURCE_FIELD_NAME` in `tag-element.js`). `toTagElement()` writes the element from the current
values, and also from the values read back from `__tag_source`; if both give the same text, nothing
was edited and the source is returned as written. Otherwise the new element is written. So MDX
output can only change by keeping more of what the author wrote.

### 6. Statements on insert: `onInsertComponent`

| Commit      | Subject                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `f271bed26` | Make the `onInsertComponent` hook of an editor syntax public, so a syntax can add to the statements of a field when a component is inserted |

5.11 added the `import` of a `jsx` component on insert (`jsx-import.js`). That is now generic:
`statements.js` (`updateStatements()`) collects the blocks of statements at the top level of the
field, calls the syntax's `onInsertComponent({ component, statements })`, and puts the returned
source in place of the first block (or in a new block at the top). `undefined`, or the first
block's own source, changes nothing. A component inserted at the top level is added in the same
editor update, so one undo removes both; one inserted inside another component gets its statement
in the editor of the root field, as a statement can only be at the top level. MDX's hook is a few lines in `syntaxes/mdx/index.js` around `addImportStatement()`;
`syntaxes/mdx/import.js` (5.11's `jsx-import.js`, 127 lines) is down to the MDX part, 55 lines. This repository's SvelteKit site
uses the same hook to add a `<script>` with the import.

**Look at**: `statements.js` and `statements.test.js`, and that `syntaxes/mdx/import.test.js` keeps
5.11's cases.

### 7. Tests and types

| Commit      | Subject                                                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `9bd911044` | Select the locked MDX syntax in the end-to-end tests by its generic class                                                                                |
| `83fc87727` | Cover the branches of the tag element and the statements that no test reached                                                                            |
| `2a436702b` | Type the arrays and objects in the value of a syntax attribute as `unknown`, like Sveltia UI, since the type alias of a `@typedef` can’t refer to itself |
| `f5646d5bb` | Add an end-to-end test for the editor syntaxes registered with `CMS.registerEditorSyntax()` and the components written as their tags                     |
| `b754968b6` | Check that the public editor syntax types match the ones in Sveltia UI, which `public.d.ts` can’t refer to                                               |
| `06d6210fc` | Say that the editor syntax type check runs with `pnpm check:types`, not `svelte-check`, which doesn’t check plain `.js` files                            |

- `9bd911044` changes upstream's own specs, `e2e/specs/fields/mdx.e2e.js` and
  `jsx-components.e2e.js`: `locator('.mdx')` becomes `locator('.syntax-node')`. It is the visible
  sign of the class rename in Sveltia UI `78917ae`.
- `83fc87727` keeps the 100% coverage the CMS enforces.
- `f5646d5bb`: `e2e/specs/fields/editor-syntax.e2e.js`, 11 tests in upstream's style. A syntax is
  registered by a script added after the CMS one (`addScripts()` of the fixtures), written as a
  real function in the spec. It covers locking and byte-for-byte saves, escaping, the warning in
  the syntax's own form, components edited through forms, Insert with positional parameters and
  variants, nesting, `onInsertComponent` with one undo, which components are offered where, and
  `extensions`. See [compatibility.md](compatibility.md) for the list.
- `b754968b6`: `pnpm check:types` (`tsc -p jsconfig.types.json` on
  `src/lib/types/editor-syntax-check.js`), described in [open-questions.md](open-questions.md),
  item 9. `06d6210fc` corrects its header comment, which named `svelte-check`.

## Before and after

### A 5.11 component, and the same as a tag

A `jsx` component written for 5.11 works as before, with the same output:

```js
CMS.registerEditorComponent({
	id: 'callout',
	label: 'Callout',
	jsx: { name: 'Callout', import: "import Callout from '../../components/Callout.astro';" },
	fields: [
		{ name: 'title', label: 'Callout Title', widget: 'string', required: false },
		{ name: 'children', label: 'Text', widget: 'richtext', required: false }
	]
});
```

The same component for another syntax only changes the option that says how it is written. This
is the Hugo site's note (`sites/hugo/static/admin/admin.js`, without its `icon` and `toPreview`):

```js
CMS.registerEditorComponent({
	id: 'hugo-note',
	label: 'Note',
	tag: { syntax: 'hugo', name: 'note', variant: '%' },
	fields: [
		{ name: 'title', label: 'Note Title', widget: 'string', required: false },
		{ name: 'children', label: 'Text', widget: 'richtext', required: false }
	]
});
```

- `tag.syntax` names the syntax, and the component is offered only in its fields. `jsx` is the same
  as `tag: { syntax: 'mdx', name }`, and is offered in any field, as in 5.11.
- There is no `import`: what a component needs at the top of the file is the syntax's
  `onInsertComponent`.
- `variant` and the field option `position: 0` (for `{{< youtube "ID" >}}`) are new and optional.

### A hand-written shortcode component, and a `tag` component

Without a syntax, a Hugo site writes each shortcode as a pattern component of the Decap kind, in
this shape:

```js
// One per bracket form: {{% note %}} and {{< note >}} are two components
CMS.registerEditorComponent({
	id: 'note-percent',
	label: 'Note',
	fields: [
		{ name: 'title', label: 'Title', widget: 'string' },
		{ name: 'body', label: 'Text', widget: 'markdown' }
	],
	pattern: /^{{% note(?: title="([^"]*)")? %}}\n([\s\S]*?)\n{{% \/note %}}$/m,
	fromBlock: (match) => ({ title: match[1], body: match[2] }),
	toBlock: ({ title, body }) => `{{% note title="${title}" %}}\n${body}\n{{% /note %}}`
});
```

What that costs, and what the `tag` component above does instead:

| Hand-written                                                                    | `tag` component                                                |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A regular expression and a parameter parser per component                       | One syntax reads every shortcode; the component lists fields   |
| Registered once per bracket form                                                | One component; a tag keeps the form it was read in (`variant`) |
| `toBlock` runs on every save, so every shortcode is written again               | Written back as read unless a value changed (`__tag_source`)   |
| The lazy `[\s\S]*?` stops at the first closing tag, so a note can't hold a note | Tags are paired by depth, so a component can hold itself       |
| A shortcode without a component is prose, escaped or broken on save             | It is locked and kept as written                               |
| No warning for an unclosed shortcode                                            | "The `{{% note %}}` tag on line 3 isn't closed"                |

A Hugo site on Sveltia that we looked at hand-writes about 1,450 lines of this. The demo's whole
Hugo syntax, [`syntaxes/hugo.js`](../syntaxes/hugo.js), is about 410 lines, and the site's admin
script, which registers it and five components, about 100.

### A registered syntax

The smallest useful syntax is the fixture of the CMS tests, `src/lib/test/shortcode-syntax.js`.
Shortened:

```js
const TAG_REGEX = /\{\{([<%])\s*(\/)?([\w-]+)((?:(?!\}\})[^])*?)\s*[>%]\}\}/y;

const readToken = (text, index) => {
	if (!text.startsWith('{{', index)) return null; // no token here
	TAG_REGEX.lastIndex = index;
	const [source, , isClose, name] = TAG_REGEX.exec(text) ?? [];
	if (!source) return undefined; // can't be read: rich text mode is off
	return {
		type: 'tag',
		start: index,
		end: index + source.length,
		name,
		kind: isClose ? 'close' : PAIRED_NAMES.has(name) ? 'open' : 'self-closing'
	};
};

export const shortcodeSyntax = {
	name: 'shortcode',
	startCharacters: '{',
	escapeCharacters: '{',
	allowSplitTags: true,
	readToken,
	tags: { read, write } // source to { name, kind, attributes, variant, content } and back
};
```

A site registers it with `CMS.registerEditorSyntax('shortcode', shortcodeSyntax)` before
`CMS.init()`, and a field uses it with `syntax: shortcode`. The two syntaxes of this repository
are the full versions: see [writing-a-syntax.md](writing-a-syntax.md).

## This repository

The demo adds no code to Sveltia: it registers syntaxes and components from site scripts, as any
site would.

| Commit    | Subject                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------- |
| `face22a` | Add Sveltia UI and Sveltia CMS as submodules, the workspace that links them, and the setup, dev and build scripts |
| `66e23b1` | Add the Hugo and mdsvex syntaxes as reference implementations of a registered editor syntax                       |
| `b069edc` | Add the Astro MDX, Hugo and SvelteKit mdsvex sites, with their CMS admin pages and samples                        |
| `dbb4a80` | Test the Hugo site end to end, add the README, and cut the SvelteKit site for now                                 |
| `9eea15e` | Rewrite the README and add the proposal, compatibility, guide and open questions                                  |
| `6534540` | Add CLAUDE.md and AGENTS.md for agents opening this repository                                                    |
| `38c8ad8` | Say the save bug was seen through the Hugo syntax and not yet reproduced on an unmodified 5.11                    |
| `d7a7928` | Bring back the SvelteKit and mdsvex site, wired into the scripts and the lockfile                                 |
| `4458954` | Test the SvelteKit and mdsvex site end to end                                                                     |
| `a35f722` | Test the Astro and MDX site end to end                                                                            |
| `3a4ad39` | Update Sveltia CMS to the commit that checks the editor syntax types against Sveltia UI                           |
| `937d744` | Add a commit-by-commit walkthrough of the changes, and update the docs for the three tested sites                 |
| `175af65` | Print and document /admin/index.html for the SvelteKit and Astro sites, whose dev servers don't serve /admin/     |
| `b8f3978` | Update Sveltia CMS to the commit that fixes the comment on the editor syntax type check                           |

What is where:

- `syntaxes/hugo.js` (`createHugoSyntax({ paired })`) and `syntaxes/mdsvex.js`
  (`createMdsvexSyntax()`, with `extensions: ['svx']`): the two reference syntaxes. Each starts
  with a header that explains the shape.
- `sites/hugo` (Hugo, from the `hugo-extended` npm package), `sites/astro-mdx` (Astro with MDX) and
  `sites/sveltekit-mdsvex` (SvelteKit with mdsvex, `.svx` posts): each with an admin page
  (`index.html`, `config.yml`, `admin.js`) and a broken sample outside the build.
- `scripts/`: setup (builds Sveltia UI, then the CMS against it), dev, build, test, check, and a
  small server for the CMS bundle and `/syntaxes/`.
- `tests/`: one Playwright spec per site, 17 tests in all, described in
  [compatibility.md](compatibility.md).

`38c8ad8` softened the save-bug claim until it was checked on stock 5.11.0; it now is, and the
docs say so. The commit after `b8f3978` corrects these docs against the code and adds the mdsvex
example to [writing-a-syntax.md](writing-a-syntax.md).
