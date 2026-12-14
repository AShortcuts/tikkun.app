// Svelte rules that Biome does not have yet. Biome lints everything else.
// After each Biome upgrade, run "npx biome migrate eslint --include-nursery". It prints a plan and changes
// nothing. A svelte/ rule that has left its "not yet implemented" list can move into biome.json and be
// deleted here. Delete this file and the three ESLint packages when no svelte/ rules remain.
import svelte from 'eslint-plugin-svelte'
import tseslint from 'typescript-eslint'
import svelteConfig from './svelte.config.js'

// The type-aware rule takes about three times longer, so the release check sets ESLINT_TYPED=1 and
// script/check leaves it unset.
const typed = process.env.ESLINT_TYPED === '1'

export default [
  { ignores: ['**/*.js', '**/*.mjs', '**/*.cjs'] },
  ...svelte.configs.base,
  {
    files: ['app/**/*.svelte', 'src/**/*.svelte'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        svelteConfig,
        ...(typed
          ? { projectService: true, extraFileExtensions: ['.svelte'] }
          : {}),
      },
    },
    rules: {
      'svelte/no-dom-manipulating': 'error',
      'svelte/require-store-reactive-access': 'error',
      'svelte/valid-each-key': 'error',
      'svelte/no-dupe-else-if-blocks': 'error',
      'svelte/no-dupe-use-directives': 'error',
      'svelte/no-dupe-style-properties': 'error',
      'svelte/no-unknown-style-directive-property': 'error',
      'svelte/no-raw-special-elements': 'error',
      'svelte/valid-prop-names-in-kit-pages': 'error',
      'svelte/prefer-writable-derived': 'error',
      ...(typed ? { 'svelte/no-unused-props': 'error' } : {}),
    },
  },
  {
    // Biome's useSvelteKitResolve checks goto() calls only. This rule also checks links in markup.
    files: ['src/**/*.svelte'],
    rules: { 'svelte/no-navigation-without-resolve': 'error' },
  },
]
