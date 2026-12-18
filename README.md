# sveltia-editor-syntax

A proof of concept of a pluggable syntax for the rich text editor of Sveltia CMS. In Sveltia CMS
5.11, the editor locks MDX, keeps it byte for byte and edits its components through forms. Here
the syntax is a parameter: MDX becomes the one built-in syntax, and a site registers others with
`CMS.registerEditorSyntax()`. It is shown with a real Hugo site, whose shortcodes are read by a
syntax written entirely outside Sveltia CMS.

This is a draft for the maintainer to review and rename freely, not a finished feature.

## Why

- Most of 5.11's MDX support is generic already (finding the syntax, masking it from the Markdown
  import, the locked node, the warning about unclosed tags, nesting). It is only named after MDX
  and switched on by `format: mdx`.
- Hugo sites hand-write large shortcode adapters today, and mdsvex has nothing.
- The MDX API is days old, so renaming it now costs almost nothing.
- Writing a syntax also showed what looks like a bug in 5.11: an editor component was rewritten
  from its field values on every save. See [docs/proposal.md](docs/proposal.md).

## What to look at first

1. The Hugo site in the browser: `pnpm dev:hugo`, then open the admin page (see Run it).
2. `syntaxes/hugo.js`, the syntax, and `sites/hugo/static/admin/admin.js`, which registers it and
   five components.
3. The two submodule diffs against upstream. Both are branches of forks, pinned here:

   ```sh
   git -C packages/sveltia-cms log --oneline e7e2183d7..HEAD    # 19 commits, after 5.11.0
   git -C packages/sveltia-cms diff e7e2183d7 HEAD --stat
   git -C packages/sveltia-ui log --oneline 48e84b3..HEAD       # 17 commits, 0.104.0
   git -C packages/sveltia-ui diff 48e84b3 HEAD --stat
   ```

4. The docs: [proposal](docs/proposal.md), [compatibility](docs/compatibility.md),
   [writing a syntax](docs/writing-a-syntax.md), [open questions](docs/open-questions.md).

## Run it

Requirements: Node 26, pnpm, Chromium (the tests install it through Playwright; real editing needs
a Chromium browser for the folder picker).

```sh
git clone --recursive <this repository>
cd sveltia-editor-syntax
pnpm install       # also builds Sveltia UI, then Sveltia CMS against it (a few minutes)
pnpm dev:hugo      # the CMS server and the Hugo site
pnpm test          # Playwright, Chromium: edit, save, diff and build the Hugo site
pnpm build         # builds the sites
pnpm check         # Prettier and ESLint on this repository's own files
```

- Open `http://localhost:5343/admin/`. Choose "Work with Local Repository" and pick the root of
  this repository (the folder that holds `.git`): the collection paths are relative to it.
- Ports, with their environment variables: CMS 5340 (`CMS_PORT`), Astro 5342 (`ASTRO_PORT`), Hugo
  5343 (`HUGO_PORT`). If the CMS port changes, open the admin page as
  `/admin/?cms=http://localhost:<port>`.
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

## What is here, and what is not yet

- Tested end to end: the Hugo site (`pnpm test`, 5 tests: locked shortcodes, edits that change only
  their own line, components as forms, nesting, Insert, the unclosed-tag warning, the Hugo build).
- Present but untested: `sites/astro-mdx`, an Astro + MDX site, the baseline for the built-in
  syntax (imports added on insert).
- Cut for now: a SvelteKit + mdsvex site. `syntaxes/mdsvex.js` stays, with no site.
- The CMS's own end-to-end spec for syntaxes (`editor-syntax.e2e.js`) is in the CMS submodule.

See `docs/` for the design and the open questions.
