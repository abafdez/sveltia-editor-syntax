# sveltia-editor-syntax

A proof of concept of a pluggable syntax for the Sveltia CMS rich text editor: MDX becomes one
built-in syntax, and a site registers others with `CMS.registerEditorSyntax()`. Shown with a real
Hugo site. The goal is to give the maintainer something concrete to review and rename; it is a draft.
Start with `README.md`, then `docs/`.

## Layout

- `packages/sveltia-ui`, `packages/sveltia-cms`: git submodules (forks, branch `feat/editor-syntax`).
  The real changes live there. Never edit them from here: work inside them, and their own
  `CLAUDE.md` files apply (the CMS has one).
- `syntaxes/`: `hugo.js` (Hugo shortcodes) and `mdsvex.js` (no site yet), reference implementations
  with a header explaining the shape.
- `sites/hugo` (tested), `sites/astro-mdx` (built, untested): each has
  `static|public/admin/{index.html,config.yml,admin.js}` and a broken sample in `samples/`.
- `scripts/`: Node scripts for setup, dev, build, test, check and serving the CMS bundle.
- `tests/`: Playwright, Chromium, `hugo.spec.js` (5 serial steps).
- `docs/`: `proposal.md` (the API), `compatibility.md` (5.11 and test results),
  `writing-a-syntax.md`, `open-questions.md`.

## Commands

```sh
pnpm install     # builds both submodules (postinstall runs scripts/setup.js)
pnpm dev:hugo    # CMS 5340 and Hugo 5343; /admin/ on the Hugo port
pnpm test        # Chromium, edits and builds the Hugo site
pnpm build       # the sites
pnpm check       # Prettier and ESLint on this repository's own files
pnpm run setup   # repeat the setup; --rebuild builds again (plain `pnpm setup` is a pnpm command)
```

Node 26, pnpm. Ports: `CMS_PORT` 5340, `ASTRO_PORT` 5342, `HUGO_PORT` 5343.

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
- The build step writes the saved posts into the site and restores them in a `finally`; a killed
  run can leave a modified post (check `git status`).
- A component field labelled just `Title` collides with the entry's Title field and makes tests
  flaky: use `Note Title`, `Callout Title`.
- `hugo-extended` downloads its binary from GitHub when installed.
- `pnpm dev` and the tests share port 5340; the tests reuse a running server.
- The Hugo `note` template renders Markdown only for the `%` form.
- A component whose `children` richtext is required cannot be saved empty after Insert, so the Hugo
  components have `required: false` on `children`.

## Docs

`docs/proposal.md` for the API, `docs/compatibility.md` for what changes from 5.11,
`docs/writing-a-syntax.md` for a walkthrough, `docs/open-questions.md` for what the maintainer
should decide.
