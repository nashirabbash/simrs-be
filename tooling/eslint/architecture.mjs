import { posix } from 'node:path'

const dbDrivers =
  /^(?:@prisma\/client|prisma|pg|postgres|better-sqlite3|sqlite3|bun:sqlite|node:sqlite)(?:\/|$)/
const network = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource']
const alternateHttp =
  /^(?:(?:node:)?https?|undici|node-fetch|cross-fetch|isomorphic-fetch|ky|got|superagent|ofetch|wretch|xhr2)(?:\/|$)/
const queryHooks = /^use(?:Suspense)?(?:Query|Queries|InfiniteQuery|Mutation)$/
const storage = ['localStorage', 'sessionStorage', 'indexedDB', 'caches']
const globalObjects = ['globalThis', 'window', 'self', 'global']
const routeFactories =
  /^(?:create(?:File|LazyFile|Root|Lazy)?Route|createRootRouteWithContext)$/

function sourcePath(filename) {
  const path = filename.replaceAll('\\', '/')
  const marker = path.lastIndexOf('/src/')
  return marker < 0 ? null : path.slice(marker + 5)
}

function importPath(specifier, current) {
  if (/^[@#]\//.test(specifier)) return posix.normalize(specifier.slice(2))
  if (!specifier.startsWith('.')) return null
  const path = posix.normalize(posix.join(posix.dirname(current), specifier))
  return path.startsWith('../') ? null : path
}

function layer(path, project) {
  if (!path) return null
  const name = path.replace(/\.[cm]?[jt]sx?$/, '').replace(/\/index$/, '')
  if (project === 'be') {
    if (name === 'index') return 'composition'
    if (/^db(?:\/|$)/.test(name)) return 'db'
    if (/^features\/[^/]+\/routes$/.test(name)) return 'handler'
    if (name.startsWith('features/')) return 'feature'
    return 'other'
  }
  if (/^routes(?:\/|$)/.test(name)) return 'route'
  if (/^features\/[^/]+\/hooks(?:\/|$)/.test(name)) return 'hook'
  if (name.startsWith('features/')) return 'ui'
  if (/^api(?:\/|$)/.test(name)) return 'api'
  if (/^offline(?:\/|$)/.test(name)) return 'offline'
  return 'other'
}

function keyName(node, computed) {
  return computed || node.type === 'Literal' ? node.value : node.name
}

function hasRouteConfig(node) {
  const call = node.parent.parent
  if (call.type !== 'CallExpression') return false
  const callee =
    call.callee.type === 'CallExpression' ? call.callee.callee : call.callee
  return routeFactories.test(callee.name)
}

function importsQueryHook(node) {
  if (
    node.type !== 'ImportDeclaration' &&
    node.type !== 'ExportNamedDeclaration'
  )
    return true
  return node.specifiers.some((specifier) => {
    if (specifier.importKind === 'type' || specifier.exportKind === 'type')
      return false
    if (
      specifier.type !== 'ImportSpecifier' &&
      specifier.type !== 'ExportSpecifier'
    )
      return true
    return queryHooks.test(
      keyName(specifier.imported ?? specifier.local, false),
    )
  })
}

export default {
  meta: {
    schema: [{ enum: ['be', 'web'] }],
    messages: { boundary: '{{reason}}' },
  },
  create(context) {
    const [project] = context.options
    const current = sourcePath(context.filename)
    if (!current) return {}
    const currentLayer = layer(current, project)
    const report = (node, reason) =>
      context.report({ node, messageId: 'boundary', data: { reason } })

    function checkImport(node, specifier) {
      if (
        typeof specifier !== 'string' ||
        node.importKind === 'type' ||
        node.exportKind === 'type'
      )
        return
      const target = importPath(specifier, current)
      const targetLayer = layer(target, project)
      if (project === 'be') {
        if (currentLayer !== 'db' && dbDrivers.test(specifier)) {
          report(node, 'Import database drivers only in src/db.')
        } else if (
          ['handler', 'composition'].includes(currentLayer) &&
          targetLayer === 'db'
        ) {
          report(
            node,
            'Call a feature operation instead of importing src/db from an HTTP handler.',
          )
        } else if (
          currentLayer === 'db' &&
          ['feature', 'handler', 'composition'].includes(targetLayer)
        ) {
          report(node, 'Keep src/db independent of feature and HTTP modules.')
        } else if (
          currentLayer === 'feature' &&
          ['handler', 'composition'].includes(targetLayer)
        ) {
          report(node, 'Feature logic must not import HTTP handlers.')
        } else if (
          ['handler', 'composition'].includes(currentLayer) &&
          /^(?:(?:node:)?(?:fs|https?)|axios)(?:\/|$)/.test(specifier)
        ) {
          report(node, 'Run network and file I/O through a feature operation.')
        } else if (
          specifier === 'elysia' &&
          !['handler', 'composition'].includes(currentLayer) &&
          (node.type !== 'ImportDeclaration' ||
            node.specifiers.some(
              (specifier) =>
                specifier.importKind !== 'type' &&
                specifier.imported?.name !== 't',
            ))
        ) {
          report(
            node,
            'Register Elysia handlers in src/features/<feature>/routes.ts.',
          )
        }
        return
      }

      if (alternateHttp.test(specifier)) {
        report(
          node,
          'Use Axios for frontend HTTP requests, not another HTTP client.',
        )
      } else if (currentLayer !== 'api' && /^axios(?:\/|$)/.test(specifier)) {
        report(node, 'Import Axios only in src/api.')
      } else if (
        specifier === '@tanstack/react-query' &&
        currentLayer !== 'hook' &&
        importsQueryHook(node)
      ) {
        report(
          node,
          'Use TanStack Query data hooks only in src/features/<feature>/hooks/. Elsewhere, use named imports for Query setup.',
        )
      } else if (
        ['api', 'offline'].includes(targetLayer) &&
        !['hook', 'api', 'offline'].includes(currentLayer)
      ) {
        report(
          node,
          'Access api/offline through src/features/<feature>/hooks/.',
        )
      } else if (currentLayer === 'route' && targetLayer === 'hook') {
        report(
          node,
          'Route modules must use feature UI instead of importing feature hooks.',
        )
      } else if (
        targetLayer === 'route' &&
        ['ui', 'hook', 'api', 'offline'].includes(currentLayer)
      ) {
        report(node, 'Lower layers must not import route modules.')
      } else if (
        targetLayer === 'ui' &&
        ['hook', 'api', 'offline'].includes(currentLayer) &&
        !/\.(?:types|constants|helper)\.[cm]?[jt]sx?$/.test(target) &&
        !/\.(?:types|constants|helper)$/.test(target)
      ) {
        report(
          node,
          'Lower layers must not import feature UI. Import supporting types, constants, or helpers instead.',
        )
      } else if (
        targetLayer === 'hook' &&
        ['api', 'offline'].includes(currentLayer)
      ) {
        report(node, 'API and offline modules must not import feature hooks.')
      }
    }

    function checkGlobal(node, name) {
      if (project === 'be') {
        if (
          ['handler', 'composition'].includes(currentLayer) &&
          network.includes(name)
        ) {
          report(node, `Use a feature operation instead of calling ${name}.`)
        }
        return
      }
      if (name === 'fetch' || name === 'XMLHttpRequest') {
        report(node, `Use Axios in src/api instead of ${name}.`)
        return
      }
      if (network.includes(name) && currentLayer !== 'api') {
        report(node, `Use src/api for ${name}.`)
      } else if (storage.includes(name) && currentLayer !== 'offline') {
        report(node, `Use src/offline for ${name}.`)
      }
    }

    return {
      ImportDeclaration: (node) => checkImport(node, node.source.value),
      ExportNamedDeclaration: (node) => checkImport(node, node.source?.value),
      ExportAllDeclaration: (node) => checkImport(node, node.source.value),
      ImportExpression: (node) => checkImport(node, node.source.value),
      CallExpression(node) {
        if (node.callee.name === 'require')
          checkImport(node, node.arguments[0]?.value)
      },
      Property(node) {
        if (
          currentLayer === 'route' &&
          node.parent.type === 'ObjectExpression' &&
          keyName(node.key, node.computed) === 'loader' &&
          hasRouteConfig(node)
        ) {
          report(node, 'Load data in a feature hook, not a route loader.')
        }
      },
      'Program:exit'() {
        const { globalScope } = context.sourceCode.scopeManager
        const names = [...network, ...storage, ...globalObjects]
        const refs = [...globalScope.through]
        for (const name of names)
          refs.push(...(globalScope.set.get(name)?.references ?? []))
        for (const { identifier } of refs) {
          const { parent } = identifier
          if (
            globalObjects.includes(identifier.name) &&
            parent.type === 'MemberExpression' &&
            parent.object === identifier
          ) {
            checkGlobal(parent, keyName(parent.property, parent.computed))
          } else {
            checkGlobal(identifier, identifier.name)
          }
        }
      },
    }
  },
}
