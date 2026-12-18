/**
 * Hugo shortcodes as an editor syntax for Sveltia CMS: a reference implementation of what
 * `CMS.registerEditorSyntax()` takes, written from Hugo's documented grammar
 * (https://gohugo.io/content-management/shortcodes/) to the shape of the built-in MDX syntax.
 *
 * Use it from the admin script of a site (see sites/hugo/static/admin/admin.js):
 *
 *     CMS.registerEditorSyntax('hugo', createHugoSyntax({ paired: ['note', 'columns'] }));
 *
 * then write the components as tags of the syntax with `tag: { syntax: 'hugo', name: 'note' }`.
 * The components belong to the site, not to the syntax: they are registered by the admin script.
 *
 * A syntax is an object with two parts. The tokenizer part tells the editor where a tag starts and
 * ends (`startCharacters`, `readToken`) so that it can lock what it doesn't understand and warn
 * about a tag that isn't closed. The tag part (`tags.read` and `tags.write`) turns the source of a
 * tag into the attributes of a component form, and back.
 *
 * What it reads:
 *
 * - `{{< name params >}}` (the content between the tags is passed on as written) and
 *   `{{% name params %}}` (the content is Markdown); a closing tag is `{{< /name >}}`, a
 *   self-closing one `{{< name />}}`.
 * - Parameters are all positional (`"a" 2`) or all named (`src="a" width=2`); a value is a string in
 *   double quotes (`\"` is a quote), a raw string in backticks, or unquoted: a number, `true` or
 *   `false`, or else a word.
 * - A shortcode with a comment inside, in the form Hugo documents for showing a shortcode as text,
 *   is an escaped shortcode, which Hugo prints as the shortcode it contains. They are kept as written, and shown in the preview as code.
 *
 * Whether `{{< name >}}` opens a pair or stands alone depends on the template of the shortcode,
 * which the editor can't see: the site gives the names it knows to be paired, and any other name is
 * paired if a closing tag for it follows. Only a name on the list is warned about when it isn't
 * closed.
 *
 * Escaping: a backslash doesn't stop Hugo's lexer, so `{{<` and `{{%` in prose are written as
 * `{&#123;<` and `{&#123;%`, which Markdown shows as the same text.
 */

/**
 * @typedef {object} HugoParam
 * @property {string} [name] Name of a named parameter.
 * @property {string | number | boolean} value Value.
 */

/**
 * @typedef {object} HugoTag
 * @property {number} end End index, exclusive.
 * @property {string} name Name of the shortcode.
 * @property {'<' | '%'} variant Form of the shortcode: `<` or `%`.
 * @property {boolean} isClose Whether it is a closing tag.
 * @property {boolean} isSelfClosing Whether it ends with `/>` or `/%`.
 * @property {HugoParam[]} params Parameters.
 */

/**
 * Regular expression to match the name of a shortcode, after the bracket and whitespace.
 */
const NAME_REGEX = /[\p{L}\d_](?:[\p{L}\d_.-]|\/(?![>%]\}\}))*/uy;
/**
 * Regular expression to match the name of a named parameter and its equal sign.
 */
const PARAM_NAME_REGEX = /([\p{L}\d_][\p{L}\d_-]*)=/uy;

/**
 * Match a regular expression at the index.
 * @param {RegExp} regex Sticky regular expression.
 * @param {string} text Text.
 * @param {number} index Index.
 * @returns {RegExpExecArray | null} Result.
 */
const matchAt = (regex, text, index) => {
	regex.lastIndex = index;

	return regex.exec(text);
};

/**
 * Escape a string to be used in a regular expression.
 * @param {string} string String.
 * @returns {string} Escaped string.
 */
const escapeRegex = (string) => string.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');

/**
 * Get the end of a shortcode: the closing bracket, with the slash of a self-closing one.
 * @param {string} text Text.
 * @param {number} index Index.
 * @param {'<' | '%'} variant Form.
 * @returns {{ end: number, isSelfClosing: boolean } | undefined} Result, if the index is at the end.
 */
const readEnd = (text, index, variant) => {
	const isSelfClosing = text[index] === '/';
	const bracket = index + (isSelfClosing ? 1 : 0);

	return text.startsWith(`${variant === '<' ? '>' : '%'}}}`, bracket)
		? { end: bracket + 3, isSelfClosing }
		: undefined;
};

/**
 * Read the value of a parameter.
 * @param {string} text Text.
 * @param {number} index Index of the value.
 * @param {'<' | '%'} variant Form.
 * @returns {{ value: string | number | boolean, end: number } | undefined} Value, or `undefined`
 * if a string isn’t closed.
 */
const readValue = (text, index, variant) => {
	const quote = text[index];

	if (quote === '"') {
		let end = index + 1;
		let value = '';

		while (end < text.length) {
			if (text[end] === '\\' && text[end + 1] === '"') {
				value += '"';
				end += 2;
			} else if (text[end] === '"') {
				return { value, end: end + 1 };
			} else {
				value += text[end];
				end += 1;
			}
		}

		return undefined;
	}

	if (quote === '`') {
		const end = text.indexOf('`', index + 1);

		return end === -1 ? undefined : { value: text.slice(index + 1, end), end: end + 1 };
	}

	// Unquoted: up to whitespace or the closing bracket
	let end = index;

	while (end < text.length && !/\s/.test(text[end]) && !readEnd(text, end, variant)) {
		end += 1;
	}

	const word = text.slice(index, end);

	if (!word) {
		return undefined;
	}

	if (/^-?\d+(?:\.\d+)?$/.test(word)) {
		return { value: Number(word), end };
	}

	return { value: word === 'true' ? true : word === 'false' ? false : word, end };
};

/**
 * Read a shortcode, other than an escaped one, at the index.
 * @param {string} text Text.
 * @param {number} start Index of the `{{`.
 * @returns {HugoTag | undefined} Shortcode, or `undefined` if it isn’t a valid one.
 */
const readTag = (text, start) => {
	const variant = /** @type {'<' | '%'} */ (text[start + 2]);
	let index = start + 3;

	index += /^\s*/.exec(text.slice(index))?.[0].length ?? 0;

	const isClose = text[index] === '/';

	if (isClose) {
		index += 1;
		index += /^\s*/.exec(text.slice(index))?.[0].length ?? 0;
	}

	const nameMatch = matchAt(NAME_REGEX, text, index);

	if (!nameMatch) {
		return undefined;
	}

	const [name] = nameMatch;

	index += name.length;

	/** @type {HugoParam[]} */
	const params = [];

	while (index < text.length) {
		index += /^\s*/.exec(text.slice(index))?.[0].length ?? 0;

		const ending = readEnd(text, index, variant);

		if (ending) {
			return isClose && (ending.isSelfClosing || params.length)
				? undefined
				: { end: ending.end, name, variant, isClose, isSelfClosing: ending.isSelfClosing, params };
		}

		const paramName = matchAt(PARAM_NAME_REGEX, text, index);
		const valueStart = index + (paramName?.[0].length ?? 0);
		const result = readValue(text, valueStart, variant);

		if (!result) {
			return undefined;
		}

		params.push({ name: paramName?.[1], value: result.value });
		index = result.end;
	}

	return undefined;
};

/**
 * Read an escaped shortcode, the one with a comment inside, at the index.
 * @param {string} text Text.
 * @param {number} start Index of the `{{`.
 * @returns {number | undefined} End index, or `undefined` if it isn’t closed.
 */
const readEscaped = (text, start) => {
	const variant = text[start + 2];
	const closing = text.indexOf(`*/${variant === '<' ? '>' : '%'}}}`, start + 5);

	return closing === -1 ? undefined : closing + 5;
};

/**
 * Whether a closing tag for the name follows the index.
 * @param {string} text Text.
 * @param {number} index Index.
 * @param {string} name Name.
 * @returns {boolean} Result.
 */
const hasClosingTag = (text, index, name) =>
	new RegExp(String.raw`\{\{[<%]\s*/\s*${escapeRegex(name)}\s*[>%]\}\}`).test(text.slice(index));

/**
 * Convert the parameters to the attributes of a tag: `0`, `1`… for positional parameters. Hugo
 * doesn’t allow both kinds in a shortcode.
 * @param {HugoParam[]} params Parameters.
 * @returns {Record<string, string | number | boolean> | undefined} Attributes, or `undefined` for
 * a mix of both kinds, or a name used twice.
 */
const toAttributes = (params) => {
	/** @type {Record<string, string | number | boolean>} */
	const attributes = {};

	if (params.some(({ name }) => name) && params.some(({ name }) => !name)) {
		return undefined;
	}

	for (const [index, { name, value }] of params.entries()) {
		const key = name ?? String(index);

		if (key in attributes) {
			return undefined;
		}

		attributes[key] = value;
	}

	return attributes;
};

/**
 * Write the value of a parameter: a string in quotes, a number or a boolean as it is.
 * @param {any} value Value.
 * @returns {string} Source.
 */
const writeValue = (value) => {
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}

	const string = typeof value === 'string' ? value : JSON.stringify(value ?? '');

	if (!string.includes('"') && !/\\$/.test(string)) {
		return `"${string}"`;
	}

	// A raw string can have quotes and backslashes, but not a backtick
	return string.includes('`') ? `"${string.replaceAll('"', '\\"')}"` : `\`${string}\``;
};

/**
 * Create the Hugo syntax.
 * @param {object} [options] Options.
 * @param {string[]} [options.paired] Names of the shortcodes known to come with a closing tag.
 * @returns {object} Syntax, as `CMS.registerEditorSyntax()` takes it.
 */
export const createHugoSyntax = ({ paired = [] } = {}) => {
	const pairedNames = new Set(paired);

	return {
		label: 'Hugo',
		startCharacters: '{',
		// A shortcode can be the destination of a link or an image, like `[a]({{< ref "a.md" >}})`
		readsLinkDestinations: true,

		/**
		 * Read the token at the index: a shortcode or an escaped one. Any other `{{` is text.
		 * @param {string} text Text.
		 * @param {number} index Index.
		 * @returns {object | null | undefined} Token.
		 */
		readToken(text, index) {
			if (!text.startsWith('{{', index) || !['<', '%'].includes(text[index + 2])) {
				return null;
			}

			if (text[index + 3] === '/' && text[index + 4] === '*') {
				const end = readEscaped(text, index);

				return end === undefined ? undefined : { type: 'expression', start: index, end };
			}

			const tag = readTag(text, index);

			if (!tag) {
				return undefined;
			}

			const { end, name, variant, isClose, isSelfClosing } = tag;

			return {
				type: 'tag',
				start: index,
				end,
				name,
				variant,
				kind: isClose
					? 'close'
					: isSelfClosing
						? 'self-closing'
						: pairedNames.has(name) || hasClosingTag(text, end, name)
							? 'open'
							: 'self-closing'
			};
		},

		// Prose that looks like a shortcode: `{{` and a bracket
		needsEscape: (text) => /\{\{[<%]/.test(text),
		escape: (markdown) => markdown.replace(/\{\{(?=[<%])/g, '{&#123;'),

		// The form the shortcode was written in, `{{< a >}}` or `{{% a %}}`
		formatTag: (name, kind, variant = '<') =>
			`{{${variant} ${kind === 'close' ? '/' : ''}${name} ${variant === '<' ? '>' : '%'}}}`,
		// The content of a pair can have any number of paragraphs
		allowSplitTags: true,

		tags: {
			/**
			 * Read the source of a shortcode, with its closing tag and what is between for a paired one.
			 * @param {string} source Source.
			 * @returns {object | undefined} Tag.
			 */
			read(source) {
				const tag = source.startsWith('{{') ? readTag(source, 0) : undefined;
				const attributes = tag && !tag.isClose ? toAttributes(tag.params) : undefined;

				if (!tag || !attributes) {
					return undefined;
				}

				const { name, variant, end } = tag;

				if (end === source.length) {
					return { name, kind: 'self-closing', attributes, variant };
				}

				const closing = new RegExp(
					String.raw`\{\{${escapeRegex(variant)}\s*/\s*${escapeRegex(name)}\s*${variant === '<' ? '>' : '%'}\}\}$`
				).exec(source);

				return !closing || closing.index < end || tag.isSelfClosing
					? undefined
					: { name, kind: 'open', attributes, variant, content: source.slice(end, closing.index) };
			},

			/**
			 * Write a shortcode. Positional parameters have no name.
			 * @param {object} parts Parts.
			 * @param {string} parts.name Name.
			 * @param {Record<string, any>} parts.attributes Attributes.
			 * @param {string} [parts.children] Content.
			 * @param {boolean} [parts.inline] Whether the shortcode is within a paragraph.
			 * @param {string} [parts.variant] `<` or `%`. Default: `<`.
			 * @returns {string} Source.
			 */
			write({ name, attributes, children, inline = false, variant = '<' }) {
				const params = Object.entries(attributes)
					.filter(([, value]) => value !== undefined)
					.map(([key, value]) => (/^\d+$/.test(key) ? '' : `${key}=`) + writeValue(value));

				const end = variant === '%' ? '%' : '>';
				const open = `{{${variant} ${[name, ...params].join(' ')} ${end}}}`;
				const close = `{{${variant} /${name} ${end}}}`;

				if (!children) {
					return pairedNames.has(name) ? `${open}${close}` : open;
				}

				return inline ? `${open}${children}${close}` : `${open}\n${children}\n${close}`;
			},

			// Plain text between the tags, as for the `escape` above
			escapeContent: (text) => text.replace(/\{\{(?=[<%])/g, '{&#123;'),
			unescapeContent: (text) => text.replaceAll('{&#123;', '{{')
		}
	};
};
