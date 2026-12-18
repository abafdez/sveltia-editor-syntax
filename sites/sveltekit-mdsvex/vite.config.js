import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vite';

const port = Number(process.env.SVELTEKIT_PORT ?? 5341);

export default defineConfig({
	plugins: [
		// `.svx` files are Markdown compiled into Svelte components. The CMS picks the `mdsvex` syntax
		// for them from the extension, see static/admin/admin.js. No template: the post page draws the
		// title around the body.
		mdsvex({ extensions: ['.svx'], select_template: () => false }),
		// Static, so `pnpm build` prerenders every post: a post mdsvex can't compile fails it
		sveltekit({ adapter: adapter() })
	],
	server: { port, strictPort: true },
	preview: { port, strictPort: true }
});
