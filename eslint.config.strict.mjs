// Strict, type-aware lint. Advisory for now: it reports the findings that the
// project should eventually clear. The blocking CI path (`npm run lint`) uses
// eslint.config.mjs, so tightening this file never breaks the existing gate.
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'test-results/**',
      'playwright-report/**',
      'e2e/**',
      'design/**',
      'sandbox/**',
      'server/**',
      'playwright.config.ts',
      '**/*.mjs',
      '**/*.cjs',
      '**/*.js',
    ],
  },
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  unicorn.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Off deliberately: these express one style preference, and the project
      // already has a different, consistent one. "Fixing" them is churn with no
      // gain in correctness or readability.
      // null is meaningful in this codebase: DB rows carry null, and React state
      // uses T | null to tell "no value yet" apart from "no value".
      'unicorn/no-null': 'off',
      // Components are PascalCase files, hooks are use-*.ts.
      'unicorn/filename-case': 'off',
      // Every boolean would need an is/has/can prefix, including existing
      // domain names like `disposed` and `cancelled`.
      'unicorn/consistent-boolean-name': 'off',
      // Wants Props -> Properties, ref -> reference. `Props` and DOM `*Ref` are
      // the conventions the rest of the ecosystem and the project use.
      'unicorn/name-replacements': 'off',
      // Comment layout: both of these only rewrite /* */ into // or strip the
      // JSDoc asterisk, which conflicts with the JSDoc blocks used here.
      'unicorn/single-line-block-comment-style': 'off',
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      // Wants `deleteStep` renamed because it starts with a verb, but here the
      // prefix is the subject (the delete flow), not an action.
      'unicorn/no-non-function-verb-prefix': 'off',
      // `await x.catch(() => fallback)` is the established idiom in this codebase
      // for "this call may fail and that is fine"; try/catch would be longer.
      'unicorn/prefer-await': 'off',
      // Prettier lowercases hex digits (`0x0B` -> `0x0b`) and this rule wants the
      // opposite; the formatter is the one that runs on every save, so it wins.
      'unicorn/number-literal-case': 'off',
    },
  },
  {
    // UI copy, not credentials: this file is the bilingual string dictionary.
    files: ['src/lib/i18n/strings.ts'],
    rules: { 'sonarjs/no-hardcoded-passwords': 'off' },
  },
  {
    // The decorative scene layers build their particles from a seeded PRNG.
    // `| 0` there is a 32-bit wrap (Math.trunc would not wrap), so the rule's
    // suggested rewrite would change the generated layout.
    files: ['src/components/LandingScene.tsx'],
    rules: { 'unicorn/prefer-math-trunc': 'off' },
  },
  {
    // Module-level memoisation of the lazily imported zxcvbn engine: the promise
    // itself is the cache, so the assignment is the point.
    files: ['src/lib/vault/strength.ts'],
    rules: { 'unicorn/no-top-level-assignment-in-function': 'off' },
  },
);
