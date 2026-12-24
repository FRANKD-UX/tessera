import tseslint from 'typescript-eslint';

export default [
  { ignores: ['**/dist/**', '**/node_modules/**', 'docs/discovery/m0-probe/**'] },
  ...tseslint.configs.recommended,
];
