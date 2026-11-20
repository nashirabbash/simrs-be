function initializer(node) {
  while (
    node &&
    ['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression'].includes(
      node.type,
    )
  ) {
    node = node.expression
  }
  return node
}

function functionImplementation(node) {
  return (
    node &&
    ((node.type === 'FunctionDeclaration' && node.body) ||
      node.type === 'FunctionExpression' ||
      node.type === 'ArrowFunctionExpression')
  )
}

function constantDeclaration(node) {
  const value = initializer(node.init)
  return (
    node.parent.kind === 'const' &&
    value &&
    ([
      'Literal',
      'ObjectExpression',
      'ArrayExpression',
      'TemplateLiteral',
    ].includes(value.type) ||
      /(?:config|options|settings)$/i.test(node.id.name ?? ''))
  )
}

export default {
  meta: {
    schema: [],
    messages: {
      function:
        'Split this implementation into its own file. Feature files may export at most one locally implemented function.',
      type: 'Move this exported type or interface to a *.types file.',
      constant:
        'Move this exported configuration constant to a *.constants file.',
    },
  },
  create(context) {
    const implementations = new Set()
    const inspected = new Set()
    const filename = context.filename.split(/[/\\]/).at(-1)
    const { sourceCode } = context
    const report = (node, messageId) => context.report({ node, messageId })

    function inspect(node) {
      if (!node || inspected.has(node)) return
      inspected.add(node)
      const value =
        node.type === 'VariableDeclarator' ? initializer(node.init) : node
      if (functionImplementation(value)) {
        if (implementations.size && !implementations.has(value))
          report(node, 'function')
        implementations.add(value)
      } else if (
        ['TSTypeAliasDeclaration', 'TSInterfaceDeclaration'].includes(node.type)
      ) {
        if (!filename.includes('.types.')) report(node, 'type')
      } else if (
        node.type === 'VariableDeclarator' &&
        constantDeclaration(node)
      ) {
        if (!filename.includes('.constants.')) report(node, 'constant')
      }
    }

    function inspectBinding(node, name) {
      const variable = sourceCode.getScope(node).set.get(name)
      for (const { node: definition } of variable?.defs ?? [])
        inspect(definition)
    }

    return {
      ExportNamedDeclaration(node) {
        if (node.source) return
        if (node.declaration?.type === 'VariableDeclaration') {
          for (const declaration of node.declaration.declarations)
            inspect(declaration)
        } else if (node.declaration) {
          inspect(node.declaration)
        } else {
          for (const specifier of node.specifiers)
            inspectBinding(node, specifier.local.name)
        }
      },
      ExportDefaultDeclaration(node) {
        const declaration = initializer(node.declaration)
        if (declaration.type === 'Identifier')
          inspectBinding(node, declaration.name)
        else inspect(declaration)
      },
    }
  },
}
