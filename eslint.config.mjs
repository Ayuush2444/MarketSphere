import parser from '@typescript-eslint/parser';

export default [
  { ignores: ['**/node_modules/**','**/.next/**','**/next-env.d.ts','.venv/**','.cache/**','.data/**','evidence/**'] },
  {
    files: ['apps/**/*.ts','apps/**/*.tsx','apps/**/*.mts','tests/**/*.ts','playwright.config.ts'],
    languageOptions: { parser, parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } } },
    rules: {
      'no-debugger': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-imports': ['error',{allowSeparateTypeImports:true}],
      'no-empty': ['error',{allowEmptyCatch:true}],
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'no-unused-labels': 'error',
      'prefer-const': 'error'
    }
  }
];
