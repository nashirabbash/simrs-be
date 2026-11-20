import architecture from './architecture.mjs'
import featureFile from './feature-file.mjs'
import noReactState from './no-react-state.mjs'
import noLogSink from './no-log-sink.mjs'

export const scripts = '**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}'
export const typedScripts = '**/*.{ts,cts,mts,tsx}'
export const javaScript = '**/*.{js,cjs,mjs,jsx}'

const local = {
  rules: {
    architecture,
    'feature-file': featureFile,
    'no-react-state': noReactState,
    'no-log-sink': noLogSink,
    'no-comments': {
      meta: {
        schema: [],
        messages: {
          forbidden:
            'Remove source comments. Give code descriptive names; put design rationale in the relevant documentation.',
        },
      },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (comment.type !== 'Shebang') {
                context.report({ loc: comment.loc, messageId: 'forbidden' })
              }
            }
          },
        }
      },
    },
  },
}

function names(components) {
  return [
    'warn',
    { selector: 'variable', modifiers: ['destructured'], format: null },
    {
      selector: 'variable',
      modifiers: ['const'],
      format: components
        ? ['camelCase', 'UPPER_CASE', 'PascalCase']
        : ['camelCase', 'UPPER_CASE'],
    },
    {
      selector: ['variable', 'function'],
      format: components ? ['camelCase', 'PascalCase'] : ['camelCase'],
    },
    { selector: 'typeLike', format: ['PascalCase'] },
  ]
}

export function projectPolicy(project) {
  return [
    {
      ignores: [
        '**/build/**',
        '**/dist/**',
        '**/coverage/**',
        '**/*.gen.*',
        '**/generated/**',
        '**/.venv/**',
        '**/.tanstack/**',
        '**/.rsbuild/**',
        '**/.agents/**',
      ],
    },
    {
      files: [scripts],
      linterOptions: { noInlineConfig: true },
      plugins: { simrs: local },
      rules: {
        'simrs/no-comments': 'error',
        'max-lines': ['error', { max: 300 }],
        'max-lines-per-function': 'off',
        'no-nested-ternary': 'warn',
        'no-else-return': ['warn', { allowElseIf: false }],
        'no-empty': ['error', { allowEmptyCatch: false }],
        'no-throw-literal': 'error',
        '@typescript-eslint/naming-convention': names(false),
      },
    },
    {
      files: ['**/*.{jsx,tsx}'],
      rules: { '@typescript-eslint/naming-convention': names(true) },
    },
    {
      files: [typedScripts],
      rules: {
        'no-throw-literal': 'off',
        '@typescript-eslint/only-throw-error': [
          'error',
          { allowThrowingAny: false, allowThrowingUnknown: false },
        ],
      },
    },
    {
      files: [`src/${scripts}`],
      rules: {
        'simrs/architecture': ['error', project],
        ...(project === 'web' ? { 'simrs/no-react-state': 'error' } : {}),
      },
    },
    {
      files: [`src/${scripts}`],
      ignores: ['src/logger.ts'],
      rules: { 'simrs/no-log-sink': 'error' },
    },
    {
      files: [`src/features/${scripts}`],
      rules: { 'simrs/feature-file': 'error' },
    },
  ]
}
