<script>
	let { data } = $props();
</script>

<svelte:head><title>{data.post.title}</title></svelte:head>

<article data-post={data.post.slug}>
	<h1>{data.post.title}</h1>
	<data.body />
</article>
