# sveltia-editor-syntax

A proof of concept of a pluggable syntax for the Sveltia CMS rich text editor: MDX becomes one
built-in syntax, and a site registers others with `CMS.registerEditorSyntax()`. Shown with three
sites: Hugo and SvelteKit + mdsvex with registered syntaxes, and Astro + MDX with the built-in one.
The goal is to give the maintainer something concrete to review and rename; it is a draft. Start
with `README.md`, then `docs/` (`docs/changes.md` for what the forks change, commit by commit).

## Layout

- `packages/sveltia-ui`, `packages/sveltia-cms`: git submodules (forks, branch `feat/editor-syntax`).
  The real changes live there. Never edit them from here: work inside them, and their own
  `CLAUDE.md` files apply (the CMS has one).
- `syntaxes/`: `hugo.js` (Hugo shortcodes, used by `sites/hugo`) and `mdsvex.js` (used by
  `sites/sveltekit-mdsvex`), reference implementations with a header explaining the shape.
- `sites/hugo`, `sites/sveltekit-mdsvex`, `sites/astro-mdx`, all three tested: each has
  `static|public/admin/{index.html,config.yml,admin.js}` and a broken sample in `samples/`.
- `scripts/`: Node scripts for setup, dev, build, test, check and serving the CMS bundle.
- `tests/`: Playwright, Chromium, one spec per site, each a series of serial steps:
  `hugo.spec.js` (5), `sveltekit.spec.js` (6), `astro.spec.js` (6); shared helpers, `typeText`
  included, in `helpers.js`.
- `docs/`: `changes.md` (the commits of both forks and of this repository), `proposal.md` (the
  API), `compatibility.md` (5.11, the save bug, test results), `writing-a-syntax.md`,
  `open-questions.md`.

## Commands

```sh
pnpm install         # builds both submodules (postinstall runs scripts/setup.js)
pnpm dev:hugo        # CMS 5340 and Hugo 5343; /admin/ on the site's port
pnpm dev:sveltekit   # CMS 5340 and SvelteKit 5341
pnpm dev:astro       # CMS 5340 and Astro 5342
pnpm test            # Chromium: edits, saves, diffs and builds the three sites (17 tests)
pnpm build           # the sites
pnpm check           # Prettier and ESLint on this repository's own files
pnpm run setup       # repeat the setup; --rebuild builds again (plain `pnpm setup` is a pnpm command)
```

Node 26, pnpm. Ports: `CMS_PORT` 5340, `SVELTEKIT_PORT` 5341, `ASTRO_PORT` 5342, `HUGO_PORT` 5343.

## Conventions

- Plain JavaScript with JSDoc types, never TypeScript. Tabs, single quotes, Prettier
  (`prettier.config.js`).
- pnpm, not npm.
- Commit messages: plain imperative subjects.
- Keep the repository free of private details (local paths, emails).

## What is fragile

- The tests rely on role names and labels in the CMS UI ("Insert", "Work with Test Repository",
  "Content Editor", the `Body` group) and on lazily drawn fields: a component's fields, and
  components inside components, are drawn once on screen, so scroll the group into view before
  reading them.
- The build step of each spec writes the saved posts into the site and restores them in a
  `finally`; a killed run can leave a modified post (check `git status`).
- A component field labelled just `Title` collides with the entry's Title field and makes tests
  flaky: use `Note Title`, `Callout Title`.
- A component whose `children` richtext is required cannot be saved empty after Insert: Save leaves
  the editor open. The Hugo and Astro components have `required: false` on `children`; the
  SvelteKit Callout keeps it required, so its spec types a text with `typeText()` from
  `helpers.js`. That step failed once, right after a rebuild (the editor stayed open after Save),
  and passed on the next runs.
- After text is typed in a newly inserted component, the Body toolbar stays disabled and Insert
  can't be clicked. This is stock 5.11 behaviour, not ours. Insert every component before typing
  in one (the Astro spec inserts the Badge before the Callout).
- A component inserted at the caret goes in front of a component already right after it, so find
  the new one by position (`nth(0)`, `.first()`), not `last()`.
- The warning text has Unicode isolates around the tag: match it with a regular expression, not a
  substring.
- Astro adds `data-astro-cid-…` to the elements of its components: match the built HTML with a
  regular expression.
- `hugo-extended` downloads its binary from GitHub when installed.
- `pnpm dev` and the tests share port 5340; the tests reuse a running server.
- The Hugo `note` template renders Markdown only for the `%` form.

## Docs

`docs/changes.md` for what the forks change, `docs/proposal.md` for the API,
`docs/compatibility.md` for what changes from 5.11, `docs/writing-a-syntax.md` for a walkthrough,
`docs/open-questions.md` for what the maintainer should decide.
