function keyName(node, computed = false) {
  return computed || node.type === 'Literal' ? node.value : node.name
}

export default {
  meta: {
    schema: [],
    messages: { forbidden: 'Use Redux instead of React useState.' },
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'forbidden' })
    const { sourceCode } = context

    function inspectObject(node) {
      const { parent } = node
      if (parent.type === 'AwaitExpression') {
        inspectObject(parent)
      } else if (
        parent.type === 'MemberExpression' &&
        parent.object === node &&
        keyName(parent.property, parent.computed) === 'useState'
      ) {
        report(parent.property)
      } else if (parent.type === 'VariableDeclarator' && parent.init === node) {
        if (parent.id.type === 'ObjectPattern') {
          for (const property of parent.id.properties) {
            if (
              property.type === 'Property' &&
              keyName(property.key, property.computed) === 'useState'
            )
              report(property)
          }
        } else if (
          parent.id.type === 'Identifier' &&
          node.type !== 'Identifier'
        ) {
          inspectBinding(parent)
        }
      }
    }

    function inspectBinding(node) {
      const [variable] = sourceCode.getDeclaredVariables(node)
      for (const reference of variable?.references ?? []) {
        if (reference.isRead()) inspectObject(reference.identifier)
      }
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value !== 'react' || node.importKind === 'type') return
        for (const specifier of node.specifiers) {
          if (specifier.importKind === 'type') continue
          const imported = specifier.imported && keyName(specifier.imported)
          if (imported === 'useState') {
            report(specifier)
          } else if (
            specifier.type !== 'ImportSpecifier' ||
            imported === 'default'
          ) {
            inspectBinding(specifier)
          }
        }
      },
      ExportNamedDeclaration(node) {
        if (node.source?.value !== 'react' || node.exportKind === 'type') return
        for (const specifier of node.specifiers) {
          if (
            specifier.exportKind !== 'type' &&
            keyName(specifier.local) === 'useState'
          )
            report(specifier)
        }
      },
      ExportAllDeclaration(node) {
        if (node.source.value === 'react' && node.exportKind !== 'type')
          report(node)
      },
      ImportExpression(node) {
        if (node.source.value === 'react') inspectObject(node)
      },
      CallExpression(node) {
        if (
          node.callee.name === 'require' &&
          node.arguments[0]?.value === 'react'
        )
          inspectObject(node)
      },
    }
  },
}
