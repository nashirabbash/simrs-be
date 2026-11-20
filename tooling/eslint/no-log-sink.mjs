function propertyName(node) {
  return node.computed ? node.property.value : node.property.name
}

function memberOf(node) {
  const parent = node.parent
  return parent.type === 'MemberExpression' && parent.object === node
    ? propertyName(parent)
    : undefined
}

function usesProcessSink(node) {
  if (['stdout', 'stderr'].includes(memberOf(node))) return true
  const { parent } = node
  return (
    parent.type === 'VariableDeclarator' &&
    parent.init === node &&
    parent.id.type === 'ObjectPattern' &&
    parent.id.properties.some(
      (property) =>
        property.type === 'Property' &&
        ['stdout', 'stderr'].includes(property.key.name ?? property.key.value),
    )
  )
}

export default {
  meta: {
    schema: [],
    messages: {
      sink: 'Use log() from src/logger.ts instead of writing directly to console, stdout, or stderr.',
    },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'sink' })
    const inspectModule = (node, source) => {
      if (['node:console', 'console'].includes(source)) report(node)
      if (!['node:process', 'process'].includes(source)) return
      for (const specifier of node.specifiers ?? []) {
        if (
          ['stdout', 'stderr'].includes(
            specifier.imported?.name ?? specifier.local?.name,
          )
        ) {
          report(specifier)
        } else if (
          specifier.type === 'ImportNamespaceSpecifier' ||
          specifier.type === 'ImportDefaultSpecifier' ||
          specifier.imported?.name === 'default'
        ) {
          const variable = context.sourceCode.getDeclaredVariables(specifier)[0]
          for (const { identifier } of variable?.references ?? []) {
            if (usesProcessSink(identifier)) report(identifier)
          }
        }
      }
      if (usesProcessSink(node)) report(node)
    }
    return {
      ImportDeclaration(node) {
        inspectModule(node, node.source.value)
      },
      ExportNamedDeclaration(node) {
        inspectModule(node, node.source?.value)
      },
      ExportAllDeclaration(node) {
        inspectModule(node, node.source.value)
      },
      ImportExpression(node) {
        inspectModule(node, node.source.value)
      },
      CallExpression(node) {
        if (node.callee.name === 'require')
          inspectModule(node, node.arguments[0]?.value)
      },
      'Program:exit'() {
        const { globalScope } = context.sourceCode.scopeManager
        const globals = [
          'console',
          'process',
          'globalThis',
          'global',
          'window',
          'self',
        ]
        const refs = [...globalScope.through]
        for (const name of globals)
          refs.push(...(globalScope.set.get(name)?.references ?? []))
        for (const { identifier: node } of refs) {
          if (
            node.name === 'console' ||
            (node.name === 'process' && usesProcessSink(node))
          ) {
            report(node)
          } else if (globals.slice(2).includes(node.name)) {
            const name = memberOf(node)
            if (
              name === 'console' ||
              (name === 'process' && usesProcessSink(node.parent))
            )
              report(node)
          }
        }
      },
    }
  },
}
