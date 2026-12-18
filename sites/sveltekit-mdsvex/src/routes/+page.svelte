<script>
	import { posts } from '#lib/posts.js';
</script>

<svelte:head><title>SvelteKit + mdsvex</title></svelte:head>

<h1>SvelteKit + mdsvex</h1>
<ul>
	{#each posts as post (post.slug)}
		<li><a href="/posts/{post.slug}/">{post.title}</a></li>
	{/each}
</ul>
