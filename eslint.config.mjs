import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import noContractDeclarations from './tools/eslint/rules/no-contract-declarations-in-runtime-files.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-test/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/.eslintcache',
      '**/.agent*/**',
      '**/.opencode/**',
      '**/.delegate/**',
      '**/.omp/**',
      '**/infrastructure/automation/**',
      '**/mdPlanFiles/**',
      '**/backups/**',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['apps/**/*.ts', 'libs/**/*.ts', 'infrastructure/database/**/*.ts', 'test/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      local: {
        rules: {
          'no-contract-declarations-in-runtime-files': noContractDeclarations,
        },
      },
    },
    rules: {
      'local/no-contract-declarations-in-runtime-files': 'error',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../../apps/*', '../../../apps/*'],
              message: 'Applications must not import another application.',
            },
            {
              group: ['../../libs/*/src/*', '../../../libs/*/src/*'],
              message: 'Import libraries through their public @app/<library> boundary.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*/**'],
              message: 'Applications must not import another application.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.cjs', '**/*.mjs', '**/*.config.{js,mjs,cjs}', 'tools/**/*.mjs', 'test/**/*.mjs'],
    languageOptions: {
      globals: {
        Buffer: 'readonly',
        __dirname: 'readonly',
        console: 'readonly',
        module: 'readonly',
        require: 'readonly',
        process: 'readonly',
        URL: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  prettier,
);
