import js from '@eslint/js';
import globals from 'globals';

export default [
	{ ignores: ['packages/', '**/node_modules/', '**/dist/', '**/build/', '**/.svelte-kit/', '**/.astro/'] },
	js.configs.recommended,
	{
		files: ['scripts/**/*.js', 'tests/**/*.js', 'eslint.config.js', 'prettier.config.js'],
		languageOptions: { globals: globals.node }
	},
	{
		files: ['syntaxes/*.js', 'sites/*/static/admin/*.js', 'sites/*/public/admin/*.js'],
		languageOptions: { globals: globals.browser }
	}
];
