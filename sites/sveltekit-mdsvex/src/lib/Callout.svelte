<script>
	/** @type {{ kind?: 'info' | 'warning', title?: string, children?: import('svelte').Snippet }} */
	let { kind = 'info', title = '', children } = $props();
</script>

<aside class="callout {kind}" data-callout={kind}>
	{#if title}<strong>{title}</strong>{/if}
	{@render children?.()}
</aside>

<style>
	.callout {
		border-left: 4px solid #2a6df4;
		padding: 0.5rem 1rem;
		margin: 1rem 0;
		background: #eef3fe;
	}
	.warning {
		border-color: #d97706;
		background: #fef6e7;
	}
</style>
