import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { projectPolicy, typedScripts } from './tooling/eslint/policy.mjs'

export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.jsx'],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: [typedScripts],
    languageOptions: { parserOptions: { projectService: true } },
  },
  ...projectPolicy('be'),
]
