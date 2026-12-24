// Catches slips that no test may run into: names that don't exist, code that
// can't be reached, leftovers nobody uses. Style is left alone.

import globals from 'globals';

export default [
  { ignores: ['dist/', '.shots/', 'desktop/app/', 'desktop/out/', '**/node_modules/'] },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-class-members': 'error',
      'no-self-assign': 'error',
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'use-isnan': 'error',
    },
  },
];
