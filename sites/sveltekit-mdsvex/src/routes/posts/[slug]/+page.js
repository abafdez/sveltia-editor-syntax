import { error } from '@sveltejs/kit';
import { loadPost, posts } from '#lib/posts.js';

export const entries = () => posts.map(({ slug }) => ({ slug }));

export async function load({ params }) {
	const post = posts.find(({ slug }) => slug === params.slug);
	const body = await loadPost(params.slug);

	if (!post || !body) {
		error(404, 'No such post');
	}

	return { post, body };
}
