# Open questions for the maintainer

Checked against the pinned commits (Sveltia UI `0d59518`, Sveltia CMS `06d6210fc`). The commits
named here are described in [changes.md](changes.md).

## The API

1. Names: `registerEditorSyntax`, `syntax`, `tag`, `position`, `variant`, `onInsertComponent`,
   `statement`, `expression`, `comment`, `readsLinkDestinations`, `extensions`.
2. Docs pages on sveltiacms.app. The CMS types link to `/docs/api/editor-syntaxes`, which does not
   exist; `tag`, `position` and `syntax` also need entries on the existing pages.
3. The Japanese `config.syntax_ignored` string was written by the author and needs checking.
   Japanese `mdx_issue.unreadable` still says MDX.
4. `onInsertComponent` can only replace the first block of statements, or add a block at the top
   when there is none. So the demo's mdsvex hook leaves a post whose first block is a `<style>` or a
   `<script module>` without the import: it returns `undefined` there. A `string[]` result, one
   source per block, would let it add to the instance `<script>` wherever it is.
5. `__tag_source` is on every tag component, MDX included.
6. A paired tag without `toPreview` previews as code around its content.
7. The CMS preview shows a link whose destination holds syntax as text.
8. The floating link editor refuses a typed URL whose syntax has `&` or `\` before the first `/`.
9. **The two copies of the syntax type.** `EditorSyntax` in the CMS copies `TextEditorSyntax` of
   Sveltia UI, because `public.js` becomes the published `public.d.ts`, and Sveltia UI is bundled,
   not a dependency of the package, so the declarations can't refer to it. Since `b754968b6` the
   CMS checks that they match: `pnpm check:types` runs `tsc -p jsconfig.types.json` on
   `src/lib/types/editor-syntax-check.js`, a JSDoc-only file that is not built or published. It
   asserts that `EditorSyntax` and `TextEditorSyntax` are assignable both ways, and so are the token,
   value, tag, tag parts and tags types; a drifted member fails with "Type 'false' does not satisfy
   the constraint 'true'". It leaves out on purpose what the two don't share: `onInsertComponent`
   and `extensions` are only in the CMS, `name` is optional in the CMS (the registration fills it
   in, so it is compared as `Required<>`), and the `escape` node is checked one way (Sveltia UI
   passes a Lexical `TextNode`; the CMS type has only `getTextContent()`). `pnpm check` runs
   every `check:*` script, so CI's Check job picks it up. It needs a new script because
   `svelte-check` doesn't check plain `.js` files. Notes:
   - It can only pass once the installed `@sveltia/ui` has these types, that is, in CI, after a
     Sveltia UI release with them. That is the order anyway: the Sveltia UI change, a release, then
     the CMS change with "Update dependencies" first.
   - A stale or older Sveltia UI build fails it, which is the point, but locally it means rebuilding
     the UI's declarations first. This repository's `pnpm check` doesn't run it.
10. Built-in syntaxes: MDX stays built in. Should others (Hugo, mdsvex) ship as packages or as lazy
    chunks of the CMS? The maintainer's call.
11. Keep the deprecated `findMdxTokens` alias at all, with the API this young?

## Behaviour seen while testing

12. **The save bug in 5.11.0** (an untouched component whose form is drawn is rewritten on save; see
    [compatibility.md](compatibility.md)) is fixed here by `b9c35b788`. It is a bug of 5.11 on its
    own, so it could be fixed apart from this proposal, before it. No upstream issue exists yet.
13. **The toolbar after typing in a new component** stays disabled, on stock 5.11.0 too (see
    [compatibility.md](compatibility.md)). Not changed here; worth an issue of its own.
14. A component whose `children` richtext is required can't be saved after Insert until text is
    typed in it: Save leaves the editor open. That may be what `required` should do, but the
    message is easy to miss. This repository's Hugo and Astro components set `required: false`;
    the SvelteKit Callout keeps it required, and its spec types a text. Not checked on stock 5.11.
15. A component field named `title` can race with the entry's Title field in tests: with six
    workers, the new e2e spec once found two inputs for the entry's Title while a component with
    a `title` field was being drawn. The spec now names that field `heading`; upstream's `jsx-components.e2e.js` has one named `title`
    (labelled "Callout Title") and could hit the same. Not seen failing there.

## Left as site choices

mdsvex's `{:else}` is a standalone tag named `:else`; Hugo's escaped shortcode is an `expression`.
`parseLiteral()` is exported for syntaxes written as packages; a site script cannot import it.

## Resolved since the first version

- The SvelteKit + mdsvex and Astro + MDX sites are tested, as is the Hugo one (17 tests).
- The save bug is confirmed on unmodified 5.11.0, no longer only on this branch's ancestors.
- `svelte-check` reported the recursive `TextEditorSyntaxValue` typedef as circular; fixed in both
  packages (`0d59518`, `2a436702b`).
- The header comment of `editor-syntax-check.js` named `svelte-check` as the check that fails at a
  drifted alias; since `06d6210fc` it names `pnpm check:types`.
