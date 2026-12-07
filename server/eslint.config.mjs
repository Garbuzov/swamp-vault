// Type-aware lint for the Fastify server. The server has no legacy lint to
// preserve, so this is strict from day one.
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      // Generated HTML coverage report: prettify.js is plain JS with no type
      // information, so type-aware rules crash on it instead of reporting.
      'coverage/**',
      'eslint.config.mjs',
      'vitest.config.ts',
      '**/*.mjs',
      '**/*.cjs',
    ],
  },
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
);
