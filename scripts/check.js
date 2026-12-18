/**
 * Check the demo's own files with Prettier and ESLint. The submodules in packages/ are not
 * touched: they have their own checks.
 */

import { run } from './lib.js';

run('pnpm', ['exec', 'prettier', '--check', '.']);
run('pnpm', ['exec', 'eslint', '.']);
