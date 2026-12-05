// ESLint v10 flat config for scan_wifi (React Native Expo SDK 58)

const parser = require('@typescript-eslint/parser');
const plugin = require('@typescript-eslint/eslint-plugin');
const importPlugin = require('eslint-plugin-import');

module.exports = [
  {
    ignores: [
      'referensi_github',
      'referensi_github/**',
      'node_modules/**',
      'android/**',
      'ios/**',
      'docs/react_expo/eslint.config.js.disabled',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser,
      parserOptions: {
        project: ['./tsconfig.json'],
      },
    },
    plugins: {
      '@typescript-eslint': plugin,
      import: importPlugin,
    },
    rules: {
      /* === TypeScript Runtime Safety (mencegah bug runtime) === */
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',

      /* === TypeScript Strict Type Safety (ketat, mencegah bug tipe) === */
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/prefer-nullish-coalescing': 'warn',
      '@typescript-eslint/prefer-optional-chain': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-unnecessary-condition': 'error',

      /* === Type Assertition (larang 'as' untuk type safety) === */
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],

      /* === Code Style === */
      eqeqeq: ['error', 'always'],
      semi: ['error', 'always'],
      quotes: ['error', 'single'],

      /* === Import ordering === */
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'import/first': 'error',
      'import/no-duplicates': 'error',
      'import/newline-after-import': 'warn',

      /* === Deprecated API === */
      '@typescript-eslint/no-deprecated': 'warn',

      /* === Unused / Console / Debugger === */
      'no-unused-vars': 'off',
      'no-console': 'off',
      'no-debugger': 'error',
    },
  },
];
