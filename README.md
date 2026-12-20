# sveltia-editor-syntax

> [!NOTE]
> **Merged, and archived.** This proposal went into
> [Sveltia CMS 5.14.0](https://github.com/sveltia/sveltia-cms/releases/tag/v5.14.0)
> ([`20a9be4`](https://github.com/sveltia/sveltia-cms/commit/20a9be469c10b4db5ad7229cb98252cc29854d42),
> which closes [#1251](https://github.com/sveltia/sveltia-cms/issues/1251)) and Sveltia UI 0.107.0
> ([`21770e6`](https://github.com/sveltia/sveltia-ui/commit/21770e6e0ea6dd3b809df90248268196fb1b8d67)),
> reworked by the maintainer. This repository stays as the proposal was reviewed: it runs only on
> the forks pinned as submodules, not on the release. For a site, use the release and its
> documentation. The main differences in 5.14.0:
>
> - A registered syntax is chosen with `format: <name>`, like the built-in ones; there is no
>   separate `syntax` option.
> - Positional arguments are listed on the component, in `tag.positional`.
> - The names `hugo`, `mdsvex` and `liquid` are reserved for future built-in syntaxes, so the
>   syntaxes here would need other names.
> - `onInsertComponent` returns an array of strings.

A proof of concept of a pluggable syntax for the rich text editor of Sveltia CMS. In Sveltia CMS
5.11, the editor locks MDX, keeps it byte for byte and edits its components through forms. Here
the syntax is a parameter: MDX becomes the one built-in syntax, and a site registers others with
`CMS.registerEditorSyntax()`. It is shown with three real sites, each built by its own framework:
Hugo with shortcodes and SvelteKit with mdsvex, whose syntaxes are written entirely outside Sveltia
CMS, and Astro with MDX, the built-in syntax, as the baseline.

This is a draft for the maintainer to review and rename freely, not a finished feature.

## What changed

The changes live in two forks, pinned here as submodules: Sveltia UI, 17 commits on 0.104.0, and
Sveltia CMS, 21 commits after 5.11.0. Every move of a file is a commit of its own.
**[docs/changes.md](docs/changes.md) walks through them commit by commit**, grouped by concern,
with what to read closely and what to skim, and before-and-after examples.

## Why

- Most of 5.11's MDX support is generic already (finding the syntax, masking it from the Markdown
  import, the locked node, the warning about unclosed tags, nesting). It is only named after MDX
  and switched on by `format: mdx`.
- Hugo sites hand-write large shortcode adapters today, and mdsvex has nothing.
- The MDX API is days old, so renaming it now costs almost nothing.
- Writing a syntax also showed a bug that is in 5.11.0 as published: an editor component whose form
  has been drawn is written again from its fields on save, even if nobody touched it (prop order,
  quotes). This branch keeps untouched components byte for byte. See
  [docs/compatibility.md](docs/compatibility.md).

## What to look at first

1. [docs/changes.md](docs/changes.md): the commits, and where to start reading the code.
2. A site in the browser: `pnpm dev:hugo` (or `dev:sveltekit`, `dev:astro`), then its admin page
   (see Run it).
3. `syntaxes/hugo.js`, a syntax, and `sites/hugo/static/admin/admin.js`, which registers it and
   five components. `syntaxes/mdsvex.js` and `sites/sveltekit-mdsvex/static/admin/admin.js` do the
   same for mdsvex, with an `onInsertComponent` that adds the `<script>` import.
4. The two submodule diffs against upstream:

   ```sh
   git -C packages/sveltia-cms log --oneline e7e2183d7..HEAD    # 21 commits, after 5.11.0
   git -C packages/sveltia-cms diff -M e7e2183d7 HEAD --stat
   git -C packages/sveltia-ui log --oneline 48e84b3..HEAD       # 17 commits, 0.104.0
   git -C packages/sveltia-ui diff -M 48e84b3 HEAD --stat
   ```

5. The other docs: [proposal](docs/proposal.md) (the API), [compatibility](docs/compatibility.md)
   (5.11, the save bug, test results), [writing a syntax](docs/writing-a-syntax.md),
   [open questions](docs/open-questions.md).

## Run it

Requirements: Node 26, pnpm, Chromium (the tests install it through Playwright; real editing needs
a Chromium browser for the folder picker).

```sh
git clone --recursive <this repository>
cd sveltia-editor-syntax
pnpm install         # also builds Sveltia UI, then Sveltia CMS against it (a few minutes)
pnpm dev:hugo        # the CMS server and the Hugo site
pnpm dev:sveltekit   # the CMS server and the SvelteKit + mdsvex site
pnpm dev:astro       # the CMS server and the Astro + MDX site
pnpm test            # Playwright, Chromium: edit, save, diff and build all three sites (17 tests)
pnpm build           # builds the sites
pnpm check           # Prettier and ESLint on this repository's own files
```

- Open the admin page of the site: `http://localhost:5343/admin/` (Hugo),
  `http://localhost:5341/admin/index.html` (SvelteKit), `http://localhost:5342/admin/index.html` (Astro: the dev servers of SvelteKit and Astro
  don't serve `/admin/` itself). Choose "Work
  with Local Repository" and pick the root of this repository (the folder that holds `.git`): the
  collection paths are relative to it.
- Ports, with their environment variables: CMS 5340 (`CMS_PORT`), SvelteKit 5341
  (`SVELTEKIT_PORT`), Astro 5342 (`ASTRO_PORT`), Hugo 5343 (`HUGO_PORT`). If the CMS port changes,
  add `?cms=http://localhost:<port>` to the admin page's address (`pnpm dev` prints it).
- `pnpm run setup` repeats the setup (`--rebuild` builds again). Plain `pnpm setup` is a pnpm
  command, not this one.
- `hugo-extended` downloads the Hugo binary from GitHub when it is installed.

## The submodules

`packages/sveltia-ui` and `packages/sveltia-cms` are forks on the branch `feat/editor-syntax`, pinned
to the commits that were tested. They are never edited here: the real changes live in them, and each
has its own history. A root `pnpm-workspace.yaml` links the CMS to the UI submodule, so one copy of
Svelte is installed and no submodule file changes.

- Update to the tip of the branch: `git submodule update --remote`, then `pnpm run setup --rebuild`.
- Diff against upstream: add the upstream repository as a remote inside the submodule, fetch it and
  diff against `upstream/main`, for example
  `git -C packages/sveltia-cms remote add upstream https://github.com/sveltia/sveltia-cms.git`.
  The UI's upstream is `https://github.com/sveltia/sveltia-ui.git`.
- Point one at your own checkout: `git config -f .gitmodules submodule.packages/sveltia-cms.url
<path or URL>`, then `git submodule sync` and `git submodule update --init --remote`. Don't commit
  that change unless you mean it.

## What is here

- Three sites, all tested end to end by `pnpm test` (17 tests): Hugo with `syntax: hugo` (5),
  SvelteKit with mdsvex, where `.svx` files get the syntax from its `extensions` (6), and Astro with
  MDX by extension, with no `syntax` option at all (6). Each spec checks that untouched syntax is
  kept byte for byte, that a component edited through its form changes only its own tag, Insert,
  nesting, the unclosed-tag warning and a build of the site from the saved files. See
  [docs/compatibility.md](docs/compatibility.md) for what each proves.
- The CMS's own end-to-end spec for syntaxes, `e2e/specs/fields/editor-syntax.e2e.js` (11 tests),
  is in the CMS submodule.
- Not here: Liquid or Markdoc sites. Sveltia UI's tests use a small Liquid-like syntax as a fixture.

See `docs/` for the design and the open questions.
