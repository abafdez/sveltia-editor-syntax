import js from '@eslint/js';
import globals from 'globals';

export default [
	{
		ignores: [
			'packages/',
			'**/node_modules/',
			'**/dist/',
			'**/build/',
			'**/.svelte-kit/',
			'**/.astro/'
		]
	},
	js.configs.recommended,
	{
		files: ['scripts/**/*.js', 'tests/**/*.js', '*.js', 'sites/*/*.mjs', 'sites/*/vite.config.js'],
		languageOptions: { globals: globals.node }
	},
	{
		files: [
			'tests/helpers.js',
			'syntaxes/*.js',
			'sites/*/static/admin/*.js',
			'sites/*/public/admin/*.js'
		],
		languageOptions: { globals: { ...globals.node, ...globals.browser } }
	}
];
