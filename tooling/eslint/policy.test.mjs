import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath, URL } from 'node:url'
import { test } from 'node:test'

function lintFor(project) {
  const packageFile = new URL(
    `../../../${project}/package.json`,
    import.meta.url,
  )
  const { ESLint } = createRequire(packageFile)('eslint')
  return new ESLint({ cwd: fileURLToPath(new URL('.', packageFile)) })
}

async function issues(lint, filePath, text) {
  const [result] = await lint.lintText(text, { filePath })
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages))
  return result.messages.flatMap(({ ruleId }) => (ruleId ? [ruleId] : []))
}

const longFunction = (fileLines) =>
  `export function run(value) {\n${'  value += 1\n'.repeat(fileLines - 3)}  return value\n}\n`

for (const project of ['be', 'web']) {
  test(`${project}: limits files, not functions; rejects inline directives`, async () => {
    const lint = lintFor(project)
    const fixture = 'src/features/loans/approve.mjs'
    assert.deepEqual(await issues(lint, fixture, longFunction(300)), [])
    assert.deepEqual(await issues(lint, fixture, longFunction(301)), [
      'max-lines',
    ])
    assert.deepEqual(
      await issues(lint, fixture, '/* eslint-disable */\nthrow 1'),
      ['simrs/no-comments', 'no-throw-literal'],
    )
  })
}

test('backend: handler uses a feature operation; feature uses DB', async () => {
  const lint = lintFor('be')
  const handler = 'src/features/loans/routes.mjs'
  assert.deepEqual(
    await issues(lint, handler, "export { db } from '../../db/index.mjs'"),
    ['simrs/architecture'],
  )
  assert.deepEqual(
    await issues(lint, handler, "export { approve } from './approve.mjs'"),
    [],
  )
  assert.deepEqual(
    await issues(
      lint,
      'src/features/loans/approve.mjs',
      "export { db } from '../../db/index.mjs'",
    ),
    [],
  )
})

test('frontend: only hooks access data modules; raw I/O stays in its owner', async () => {
  const lint = lintFor('web')
  const ui = 'src/features/loans/LoanPage.mjs'
  const hook = 'src/features/loans/hooks/useLoan.mjs'
  assert.deepEqual(await issues(lint, ui, "import('#/api/loans')"), [
    'simrs/architecture',
  ])
  assert.deepEqual(await issues(lint, hook, "import('#/api/loans')"), [])
  assert.deepEqual(
    await issues(lint, hook, 'globalThis.localStorage.clear()'),
    ['simrs/architecture'],
  )
  assert.deepEqual(
    await issues(
      lint,
      'src/offline/queue.mjs',
      'globalThis.localStorage.clear()',
    ),
    [],
  )
  assert.deepEqual(
    await issues(
      lint,
      'src/routes/loans.mjs',
      'createFileRoute("/loans")({ loader: load })',
    ),
    ['simrs/architecture'],
  )
})

test('frontend: Axios owns HTTP and TanStack Query hooks stay in feature hooks', async () => {
  const lint = lintFor('web')
  const api = 'src/api/loans.mjs'
  const ui = 'src/features/loans/LoanPage.mjs'
  const hook = 'src/features/loans/hooks/useLoan.mjs'
  const diagnostic = ['simrs/architecture']
  const axios = "export { default } from 'axios'"
  const query = "export { useMutation as useSave } from '@tanstack/react-query'"

  assert.deepEqual(await issues(lint, api, axios), [])
  assert.deepEqual(await issues(lint, ui, axios), diagnostic)
  assert.deepEqual(
    await issues(lint, api, "globalThis.fetch('/api/loans')"),
    diagnostic,
  )
  assert.deepEqual(await issues(lint, api, "import('node:https')"), diagnostic)
  assert.deepEqual(await issues(lint, ui, query), diagnostic)
  assert.deepEqual(await issues(lint, hook, query), [])
  assert.deepEqual(
    await issues(
      lint,
      'src/router.mjs',
      "export { QueryClient, QueryClientProvider } from '@tanstack/react-query'",
    ),
    [],
  )
})

test('frontend: detects React state through aliases without banning unrelated objects', async () => {
  const lint = lintFor('web')
  const fixture = 'src/features/loans/hooks/useLoan.mjs'
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      'import { useState as state } from "react"; state()',
    ),
    ['simrs/no-react-state'],
  )
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      'import * as React from "react"; React["useState"]()',
    ),
    ['simrs/no-react-state'],
  )
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      'import * as React from "react"; React.useEffect(() => 0); function useLocal(React) { return React.useState() }; useLocal({})',
    ),
    [],
  )
})

test('feature exports: count implementations, not aliases; logging uses its sink', async () => {
  const lint = lintFor('be')
  const fixture = 'src/features/loans/approve.mjs'
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      'export function approve() { return 1 }; export { approve as other }',
    ),
    [],
  )
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      'export function approve() { return 1 }; export default () => 2',
    ),
    ['simrs/feature-file'],
  )
  assert.deepEqual(
    await issues(
      lint,
      fixture,
      "import p from 'node:process'; p.stdout.write('message')",
    ),
    ['simrs/no-log-sink'],
  )
})
