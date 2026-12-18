<script>
	let { children } = $props();
</script>

<nav><a href="/">SvelteKit + mdsvex</a></nav>
{@render children()}

<style>
	:global(body) {
		font-family: system-ui, sans-serif;
		max-width: 42rem;
		margin: 2rem auto;
		padding: 0 1rem;
		line-height: 1.5;
	}
	nav {
		font-size: 0.9rem;
		margin-bottom: 2rem;
	}
</style>
