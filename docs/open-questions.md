# Open questions for the maintainer

1. Names: `registerEditorSyntax`, `syntax`, `tag`, `position`, `variant`, `onInsertComponent`,
   `statement`, `expression`, `comment`.
2. Docs pages on sveltiacms.app. The CMS types link to `/docs/api/editor-syntaxes`, which does not
   exist; `tag`, `position` and `syntax` also need entries on the existing pages.
3. The Japanese `config.syntax_ignored` string was written by the author and needs checking.
   Japanese `mdx_issue.unreadable` still says MDX.
4. `onInsertComponent` only changes the first statement block, so mdsvex cannot add a `<script>` to
   a post whose first block is a `<style>` or `<script module>`. A `string[]` result would allow it.
5. `__tag_source` is on every tag component, MDX included.
6. A paired tag without `toPreview` previews as code around its content.
7. The CMS preview shows a link whose destination holds syntax as text.
8. The floating link editor refuses a typed URL whose syntax has `&` or `\` before the first `/`.
9. `EditorSyntax` in the CMS copies `TextEditorSyntax` of Sveltia UI (public `.d.ts` files cannot
   reference the UI's types), so the two must be kept in step.
10. Built-in syntaxes: MDX stays built in. Should others (Hugo, mdsvex) ship as packages or as lazy
    chunks of the CMS? The maintainer's call.
11. Keep the deprecated `findMdxTokens` alias at all, with the API this young?

Left as site choices: mdsvex's `{:else}` is a standalone tag named `:else`; Hugo's escaped shortcode
is an `expression`. `parseLiteral()` is exported for syntaxes written as packages; a site script
cannot import it.
