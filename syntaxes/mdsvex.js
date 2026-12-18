/**
 * mdsvex, Markdown compiled to a Svelte component, as an editor syntax for Sveltia CMS: a reference
 * implementation of what `CMS.registerEditorSyntax()` takes, written to the shape of the built-in
 * MDX syntax. Use it from the admin script of a site (see
 * sites/sveltekit-mdsvex/static/admin/admin.js):
 *
 *     CMS.registerEditorSyntax('mdsvex', createMdsvexSyntax());
 *
 * The components belong to the site, not to the syntax: the admin script registers them with
 * `tag: { syntax: 'mdsvex', name: 'Callout' }`. The syntax reads what Svelte takes in the markup
 * of a post:
 *
 * - `{expression}` and `{@html …}`, `{@const …}`; braces inside strings, template literals and
 *   comments are skipped;
 * - blocks, `{#if a}`, `{:else if b}`, `{:else}`, `{/if}`, and the same for `each`, `await`, `key`
 *   and `snippet`: an opening and a closing tag, with `{:…}` as standalone tags between them;
 * - `<script>`, `<script context="module">`, `<script module>` and `<style>`, at the start of a
 *   block: a statement;
 * - components, `<Name prop="a" other={5} flag />` and paired ones, and `<svelte:…>` elements; a
 *   tag with a lowercase name is HTML, which the Markdown handles;
 * - `<!-- comments -->`.
 *
 * Nothing is imported from the CMS: MDX's JSX reader isn't exposed by `@sveltia/ui`, so the brace
 * scanner and the attribute reader below are written here, in a fraction of its size, because
 * Svelte's markup is simpler than JSX (an attribute value is a string or one `{expression}`). Only
 * values that are literals, like `{5}` or `{["a"]}`, are editable with the fields of a component;
 * any other, like `{items}` or `on:click={go}`, keeps the tag as code.
 */

const BLOCKS = new Set(['if', 'each', 'await', 'key', 'snippet']);
/** The characters that start syntax in prose, escaped with a backslash, as in the shared posts. */
const ESCAPE_CHARACTERS = '{}';
const NAME = String.raw`[\p{L}\d_$][\p{L}\d_$.:-]*`;
const COMPONENT_REGEX = new RegExp(
	String.raw`<(/)?([\p{Lu}][\p{L}\d_$.]*|svelte:[a-z-]+)(?=[\s/>])`,
	'uy'
);
const ATTRIBUTE_REGEX = new RegExp(String.raw`\s*(${NAME})`, 'uy');

/**
 * Get the index after the closing quote of a string, or of a template literal with `${}` in it.
 * @param {string} text Text.
 * @param {number} index Index of the opening quote.
 * @returns {number} Index after the string, or `-1` if it isn’t closed.
 */
const skipString = (text, index) => {
	const quote = text[index];

	for (let i = index + 1; i < text.length; i += 1) {
		if (text[i] === '\\') {
			i += 1;
		} else if (text[i] === quote) {
			return i + 1;
		} else if (quote === '`' && text.startsWith('${', i)) {
			const end = skipBraces(text, i + 1);

			if (end === -1) {
				return -1;
			}

			i = end - 1;
		}
	}

	return -1;
};

/**
 * Get the index after the `}` that closes the `{` at the index, skipping JavaScript strings and
 * comments.
 * @param {string} text Text.
 * @param {number} index Index of the `{`.
 * @returns {number} Index after the `}`, or `-1` if it isn’t closed.
 */
const skipBraces = (text, index) => {
	let depth = 0;

	for (let i = index; i < text.length; i += 1) {
		const char = text[i];

		if (char === '{') {
			depth += 1;
		} else if (char === '}') {
			depth -= 1;

			if (!depth) {
				return i + 1;
			}
		} else if (char === '"' || char === "'" || char === '`') {
			i = skipString(text, i) - 1;

			if (i < 0) {
				return -1;
			}
		} else if (text.startsWith('//', i)) {
			i = text.indexOf('\n', i);

			if (i === -1) {
				return -1;
			}
		} else if (text.startsWith('/*', i)) {
			i = text.indexOf('*/', i + 2) + 1;

			if (i === 0) {
				return -1;
			}
		}
	}

	return -1;
};

/**
 * Read the attributes of a component tag, from the index after its name.
 * @param {string} text Text.
 * @param {number} start Index after the name.
 * @returns {{ end: number, isSelfClosing: boolean, attributes: [string, string | { expression: string } | true][] } | undefined}
 * Result, or `undefined` if the tag isn’t closed or has a spread or a shorthand.
 */
const readAttributes = (text, start) => {
	/** @type {[string, string | { expression: string } | true][]} */
	const attributes = [];
	let index = start;

	while (index < text.length) {
		index += /^\s*/.exec(text.slice(index))?.[0].length ?? 0;

		if (text.startsWith('/>', index) || text[index] === '>') {
			const isSelfClosing = text[index] === '/';

			return { end: index + (isSelfClosing ? 2 : 1), isSelfClosing, attributes };
		}

		ATTRIBUTE_REGEX.lastIndex = index;

		const match = ATTRIBUTE_REGEX.exec(text);

		if (!match) {
			// `{...props}` or `{shorthand}`: skip it, so the tag is found, but it can’t be read as values
			const end = text[index] === '{' ? skipBraces(text, index) : -1;

			if (end === -1) {
				return undefined;
			}

			attributes.push(['{', { expression: text.slice(index, end) }]);
			index = end;
			continue;
		}

		index += match[0].length;

		if (text[index] !== '=') {
			attributes.push([match[1], true]);
			continue;
		}

		index += 1;

		const quote = text[index];

		if (quote === '"' || quote === "'") {
			const end = text.indexOf(quote, index + 1);

			if (end === -1) {
				return undefined;
			}

			attributes.push([match[1], text.slice(index + 1, end)]);
			index = end + 1;
		} else if (quote === '{') {
			const end = skipBraces(text, index);

			if (end === -1) {
				return undefined;
			}

			attributes.push([match[1], { expression: text.slice(index + 1, end - 1).trim() }]);
			index = end;
		} else {
			const word = /^[^\s"'=<>`/]+/.exec(text.slice(index))?.[0];

			if (!word) {
				return undefined;
			}

			attributes.push([match[1], word]);
			index += word.length;
		}
	}

	return undefined;
};

/**
 * Read the token at the index.
 * @param {string} text Text.
 * @param {number} index Index.
 * @param {{ isBlockStart: boolean }} context Context.
 * @returns {object | null | undefined} Token.
 */
const readToken = (text, index, { isBlockStart }) => {
	if (text[index] === '{') {
		const end = skipBraces(text, index);

		if (end === -1) {
			return undefined;
		}

		const inner = text.slice(index + 1, end - 1);
		const [, sign, name] = /^\s*([#/:])\s*([\w]+)/.exec(inner) ?? [];

		if (!sign) {
			return { type: 'expression', start: index, end };
		}

		// `{:else}` and `{:then x}` stand between the tags of a block
		return {
			type: 'tag',
			start: index,
			end,
			name: sign === ':' ? `:${name}` : name,
			kind: { '#': 'open', '/': 'close', ':': 'self-closing' }[sign]
		};
	}

	if (text.startsWith('<!--', index)) {
		const end = text.indexOf('-->', index + 4);

		return end === -1 ? undefined : { type: 'comment', start: index, end: end + 3 };
	}

	if (isBlockStart && /^<(?:script|style)(?=[\s>])/.test(text.slice(index, index + 9))) {
		const name = /^<(\w+)/.exec(text.slice(index, index + 9))?.[1];
		const end = text.indexOf(`</${name}>`, index);

		return end === -1 ? undefined : { type: 'statement', start: index, end: end + name.length + 3 };
	}

	COMPONENT_REGEX.lastIndex = index;

	const match = COMPONENT_REGEX.exec(text);

	if (!match) {
		return null;
	}

	const [source, isClose, name] = match;

	if (isClose) {
		return text[index + source.length] === '>' || /^\s*>/.test(text.slice(index + source.length))
			? { type: 'tag', start: index, end: text.indexOf('>', index) + 1, name, kind: 'close' }
			: undefined;
	}

	const tag = readAttributes(text, index + source.length);

	return tag
		? {
				type: 'tag',
				start: index,
				end: tag.end,
				name,
				kind: tag.isSelfClosing ? 'self-closing' : 'open'
			}
		: undefined;
};

/**
 * Read an attribute value as the literal it is, like `5`, `"a"` or `["a"]`.
 * @param {string | { expression: string } | true} value Value.
 * @returns {{ value: any } | undefined} Value, or `undefined` if it isn’t a literal or a string
 * that has an expression in it.
 */
const readLiteral = (value) => {
	if (typeof value === 'boolean') {
		return { value };
	}

	if (typeof value === 'string') {
		return /[{}]/.test(value) ? undefined : { value };
	}

	const { expression } = value;
	const single = /^'([^'\\]*)'$/.exec(expression);

	if (single) {
		return { value: single[1] };
	}

	try {
		return { value: JSON.parse(expression) };
	} catch {
		return undefined;
	}
};

/**
 * Write the value of an attribute: a string in quotes unless it could be read as an expression, a
 * literal in braces, and `true` as the name alone.
 * @param {string} name Name.
 * @param {any} value Value.
 * @returns {string} Source.
 */
const writeAttribute = (name, value) => {
	if (value === true) {
		return ` ${name}`;
	}

	if (typeof value === 'string' && !/["{}&]/.test(value) && !/\n/.test(value)) {
		return ` ${name}="${value}"`;
	}

	return ` ${name}={${JSON.stringify(value)}}`;
};

/**
 * Create the mdsvex syntax.
 * @returns {object} Syntax, as `CMS.registerEditorSyntax()` takes it.
 */
export const createMdsvexSyntax = () => ({
	label: 'mdsvex',
	// The body of a `.svx` file is mdsvex without a `syntax` option on the field, like `.mdx` is MDX
	extensions: ['svx'],
	startCharacters: '{<',
	readToken,
	escapeCharacters: ESCAPE_CHARACTERS,
	// Svelte blocks and their content span paragraphs
	allowSplitTags: true,
	formatTag: (/** @type {string} */ name, /** @type {string} */ kind) =>
		BLOCKS.has(name)
			? kind === 'close'
				? `{/${name}}`
				: `{#${name}}`
			: kind === 'close'
				? `</${name}>`
				: `<${name}>`,

	tags: {
		/**
		 * Read the source of a component: a self-closing tag, or its opening tag, content and closing
		 * tag.
		 * @param {string} source Source.
		 * @returns {object | undefined} Tag.
		 */
		read(source) {
			COMPONENT_REGEX.lastIndex = 0;

			const match = COMPONENT_REGEX.exec(source);

			if (!match || match[1]) {
				return undefined;
			}

			const name = match[2];
			const tag = readAttributes(source, match[0].length);
			/** @type {Record<string, any>} */
			const attributes = {};

			for (const [key, value] of tag?.attributes ?? []) {
				const literal = key === '{' ? undefined : readLiteral(value);

				if (!literal || key in attributes) {
					return undefined;
				}

				attributes[key] = literal.value;
			}

			if (!tag) {
				return undefined;
			}

			if (tag.end === source.length) {
				return tag.isSelfClosing ? { name, kind: 'self-closing', attributes } : undefined;
			}

			const closing = `</${name}>`;

			return !tag.isSelfClosing &&
				source.endsWith(closing) &&
				source.length - closing.length >= tag.end
				? {
						name,
						kind: 'open',
						attributes,
						content: source.slice(tag.end, -closing.length)
					}
				: undefined;
		},

		/**
		 * Write a component.
		 * @param {object} parts Parts.
		 * @param {string} parts.name Name.
		 * @param {Record<string, any>} parts.attributes Attributes.
		 * @param {string} [parts.children] Content.
		 * @param {boolean} [parts.inline] Whether the tag is within a paragraph.
		 * @returns {string} Source.
		 */
		write({ name, attributes, children, inline = false }) {
			const props = Object.entries(attributes)
				.filter(([, value]) => value !== undefined && value !== false)
				.map(([key, value]) => writeAttribute(key, value))
				.join('');

			if (!children) {
				return `<${name}${props} />`;
			}

			// Blank lines, so the content is Markdown and not part of a paragraph with the tags
			return inline
				? `<${name}${props}>${children}</${name}>`
				: `<${name}${props}>\n\n${children}\n\n</${name}>`;
		},

		escapeContent: (/** @type {string} */ text) => text.replace(/[{}]/g, '\\$&'),
		unescapeContent: (/** @type {string} */ text) => text.replace(/\\([{}])/g, '$1')
	}
});
