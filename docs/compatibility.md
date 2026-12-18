# Compatibility with 5.11

## What stays

- Config: `format: mdx`, the `.mdx` extension (the body of an `.mdx` file is MDX), and the `jsx`
  component option, with the same output as in 5.11. The existing MDX tests of both packages pass
  with only renamed imports.
- `jsx` components are offered and matched in any field, as in 5.11.
- The deprecated aliases `findMdxTokens`, `findMdxIssue`, `$createMdxNode`, `$isMdxNode` and
  `isEsm()` return what 5.11 did, including the token type `esm` in what `findMdxTokens()` returns.
- The `mdx` format of the Sveltia UI editor and the `mdx_issue.*` locale keys.

## What changes

- The CSS class `.mdx` is `.syntax-node`, and the Lexical node type `sui-mdx` is `sui-syntax`, with
  no alias. Hence a CMS commit that updates upstream's end-to-end selectors.
- The token type `esm` is `statement` (the deprecated `findMdxTokens()` still reports `esm`).
- A syntax node in an editor without a syntax no longer falls back to MDX.
- `findSyntaxTokens()` and `findSyntaxIssue()` require the syntax; the deprecated names default
  to MDX.
- Modules inside Sveltia UI moved (`markdown/mdx/` to `markdown/custom-syntax/` and
  `syntaxes/mdx/`, `transformers/mdx*.js` to `syntax-*.js`).
- `mdx_issue.unreadable` reads "The syntax on line {$line} can't be read." in English. Japanese
  still says MDX; other locales fall back.
- A new config warning, `config.syntax_ignored`, for `syntax` with `format: html` or `mdx`.
- Every tag component, `jsx` included, has the hidden field `__tag_source` (and `__tag_variant` with
  a variant), and an untouched component is no longer rewritten on save.

A syntax warning does not disable Save, for MDX or any syntax: the value can still be saved and the
text is kept as written.

## Test results

- Sveltia UI, text-editor unit tests: 1,433 pass.
- Sveltia CMS, unit tests on the touched folders: 4,045 pass.
- Sveltia CMS, Chromium component tests (rich text): 160 pass.
- Sveltia CMS, end to end: upstream's three MDX specs plus the new `editor-syntax.e2e.js`, 70 of 70.
- Coverage is 100% on the changed files. `svelte-check` is clean in both packages.
- This repository's `pnpm test`: 5 of 5.

## Cost

- Bundle: +8.3 KB raw (+0.3%).
- Tokenizer speed: equal to 5.11 after a fix for a loop found in review.
