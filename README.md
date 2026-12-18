# sveltia-editor-syntax

A demo of editor syntaxes for Sveltia CMS: the rich text editor keeps the tags of a site's own
syntax locked, round-trips them byte for byte, and edits the components written in it through
forms, the way Sveltia CMS 5.11 already does for MDX. Here the syntax is a parameter,
`CMS.registerEditorSyntax()`, and MDX is only the built-in one. The proposal lives in two forks, added
as submodules: `packages/sveltia-ui` and `packages/sveltia-cms`, both on the branch
`feat/editor-syntax`. They are never edited here.

The main case is `sites/hugo`: a real Hugo site whose shortcodes (`{{< >}}`, `{{% %}}`, positional
and named parameters, nested ones, `ref` links, `param` images) are read by `syntaxes/hugo.js`, a
syntax written entirely outside Sveltia CMS, and whose components (`note`, `figure`, `columns`,
`column`, `details`) are registered by the site's own admin script. `sites/astro-mdx` is the MDX
baseline (Astro components, `import` added on insert), and `syntaxes/mdsvex.js` is a second
reference syntax, for mdsvex, that no site here uses yet.

## Requirements

Node 26 (`.nvmrc`), pnpm 12 (`packageManager`), and, for the tests, Chromium, which `pnpm test`
installs through Playwright. macOS or Linux. To edit real files in the browser you need a Chromium
browser, whose folder picker "Work with Local Repository" uses.

## Commands

```sh
git clone --recursive <this repository>
cd sveltia-editor-syntax
pnpm install       # also builds Sveltia UI, then Sveltia CMS against it (a few minutes)
pnpm dev           # the CMS server and the sites; prints the addresses to open
pnpm test          # Playwright, Chromium: edit, save, diff and build the Hugo site
pnpm build         # the sites, each with its own framework
pnpm check         # Prettier and ESLint on the demo's own files
```

`pnpm dev:hugo` and `pnpm dev:astro` start one site. `pnpm run setup` repeats the setup (`--rebuild`
builds again; plain `pnpm setup` is a pnpm command, not this one). Ports: CMS 5340, Astro 5342, Hugo
5343, overridable with `CMS_PORT`, `ASTRO_PORT` and `HUGO_PORT`; with another CMS port, open a site's
admin page as `/admin/?cms=http://localhost:<port>`. In the CMS, choose "Work with Local
Repository" and open this folder, the one that holds `.git`: the collections' paths are relative to it.
