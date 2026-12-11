// eslint.config.ts
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'eslint.config.ts', 'vite.config.ts', 'scripts/**/*.ts'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.strictTypeChecked],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
      parserOptions: {
        project: ['./tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // Clean Code and strict TypeScript
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': 'allow-with-description',
        },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'max-lines-per-function': ['warn', { max: 75, skipBlankLines: true, skipComments: true }],
      complexity: ['warn', 10],
    },
  },
  // Hexagonal boundary 1: domain/ has no external dependencies
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                '@application/*',
                '@infrastructure/*',
                '@presentation/*',
                '../application/*',
                '../infrastructure/*',
                '../presentation/*',
              ],
              message:
                'VIOLACIÓN HEXAGONAL: src/domain/ no puede depender de React ni de capas externas.',
            },
          ],
        },
      ],
    },
  },
  // Hexagonal boundary 2: application/ only knows domain/ and shared/
  {
    files: ['src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                '@infrastructure/*',
                '@presentation/*',
                '../infrastructure/*',
                '../presentation/*',
              ],
              message:
                'VIOLACIÓN HEXAGONAL: src/application/ solo puede importar de domain/ y shared/.',
            },
          ],
        },
      ],
    },
  },
  // Hexagonal boundary 3: presentation/ does not import concrete infrastructure adapters
  {
    files: ['src/presentation/**/*.{ts,tsx}'],
    ignores: ['src/presentation/context/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@infrastructure/*', '../../infrastructure/*'],
              message:
                'VIOLACIÓN HEXAGONAL: presentation/ debe consumir casos de uso vía Context/Puertos, no adaptadores concretos.',
            },
          ],
        },
      ],
    },
  },
)
