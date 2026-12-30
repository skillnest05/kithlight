import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const wall = (group, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
});
export default tseslint.config(
  {
    ignores: [
      'node_modules',
      'coverage',
      '.next',
      'public',
      'art',
      'next-env.d.ts',
      'test-results',
      'playwright-report',
    ],
  },
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_' },
      ],
    },
  },
  { files: ['src/**/*.tsx'], ...reactHooks.configs.flat.recommended },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      ...wall(
        [
          'react',
          'next',
          'next/*',
          'mongodb',
          'node:*',
          '**/server/**',
          '**/client/**',
          '**/components/**',
        ],
        'src/core must stay free of UI, server and platform code.',
      ),
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'The core must not use the network.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use a seed or randomBytes.' },
      ],
    },
  },
  // The server must never learn how to open what it keeps.
  {
    files: ['src/server/**/*.ts'],
    rules: wall(
      ['**/client/**', '**/components/**', '**/core/state.ts', '**/core/events.ts'],
      'The server only handles locked boxes.',
    ),
  },
);
