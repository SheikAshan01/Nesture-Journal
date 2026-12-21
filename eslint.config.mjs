import tseslint from 'typescript-eslint';
export default [
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tseslint.parser },
    rules: {
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-unsafe-finally': 'error',
      'no-async-promise-executor': 'error',
      'no-constant-binary-expression': 'error',
    },
  },
];
