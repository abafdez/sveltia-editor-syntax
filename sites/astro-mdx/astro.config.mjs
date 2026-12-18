import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';

// Posts are .mdx files in src/content/posts. public/admin holds the CMS page (public/admin/).
export default defineConfig({
	integrations: [mdx()],
	server: { port: Number(process.env.ASTRO_PORT ?? 5342) },
	// Fail if the port is taken, rather than move to one the CMS's `site_url` doesn't know
	vite: { server: { strictPort: true } }
});
