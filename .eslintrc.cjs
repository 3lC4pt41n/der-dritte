/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint', 'import', 'react-hooks'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:import/recommended',
    'plugin:import/typescript',
    'plugin:react-hooks/recommended',
    'prettier',
  ],
  env: {
    es2022: true,
  },
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  settings: {
    'import/resolver': {
      typescript: true,
    },
  },
  rules: {
    // Keep production logs clean while still allowing error/warn diagnostics.
    'no-console': ['error', { allow: ['warn', 'error'] }],
    // Enforce predictable TS hygiene for long-term maintainability.
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      },
    ],
    // Encourage clear separation between value and type imports.
    '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'inline-type-imports' }],
    'import/no-unresolved': 'error',
    // i18next default export triggers noisy false positives in import plugin.
    'import/no-named-as-default': 'off',
    'import/no-named-as-default-member': 'off',
    // Legacy screens intentionally run effect subscriptions on mount only.
    'react-hooks/exhaustive-deps': 'off',
  },
  overrides: [
    {
      files: ['*.cjs', 'metro.config.js', 'scripts/**/*.js', 'tests/**/*.js'],
      env: {
        node: true,
      },
      rules: {
        '@typescript-eslint/no-var-requires': 'off',
      },
    },
    {
      files: ['supabase/functions/**/*.ts'],
      globals: {
        Deno: 'readonly',
      },
      rules: {
        // Deno edge functions import remote modules by URL.
        'import/no-unresolved': 'off',
      },
    },
    {
      files: ['tests/e2e/helpers/**/*.js'],
      globals: {
        // Maestro injects `output` for cross-step variables in runScript blocks.
        output: 'writable',
      },
    },
    {
      files: ['tests/unit/**/*.js'],
      rules: {
        // Node test runner + compiled artifact loading relies on CommonJS require.
        '@typescript-eslint/no-var-requires': 'off',
      },
    },
  ],
};
