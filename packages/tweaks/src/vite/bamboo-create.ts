import { createHash } from 'node:crypto'
import path from 'node:path'
import type { StyleDraft, StyleEntry } from '../protocol.ts'
import { draftObject, type BambooStyleObject } from './bamboo.ts'
import { parseSource, type EstreeNode } from './extract.ts'
import type { Edit } from './save.ts'
import { serializeLiteral } from './serialize.ts'
import { CREATED_CSS_BINDING, propName, walk, type StyleSite } from './styles.ts'

export interface BambooSourceConfig {
  cssDirectory: string
  includes(file: string): boolean
}

export interface BambooCreation {
  entry: StyleEntry
  template: string
  original: string
  binding: string
  cssImport: string
  companionImport?: string
  importAt: number
  tagEnd: number
  classAttribute?: EstreeNode
}

export type StyleSource = StyleSite | BambooCreation

const UI_MODULE = /^(?:@octane-xplat\/ui|octane-xplat\/ui)(?:\/web)?$/
const UI_ELEMENTS = new Set(['View', 'Text', 'HStack', 'VStack', 'ZStack', 'Pressable'])

function relativeModule(from: string, to: string): string {
  const relative = path.posix.relative(path.posix.dirname(from), to)
  return relative.startsWith('.') ? relative : `./${relative}`
}

export function findBambooCreations(
  code: string,
  file: string,
  config: BambooSourceConfig,
  styles: StyleSite[],
): BambooCreation[] {
  if (!/\.(?:tsx|tsrx)$/.test(file)) {
    return []
  }

  const inline = file.endsWith('.tsx') && config.includes(file)
  const destination = inline ? file : `${file}.style.ts`
  if (!config.includes(destination)) {
    return []
  }

  const program = parseSource(code, file)
  const nodes = [...walk(program)]
  const body = program.body as EstreeNode[]
  const importAt = body.find((node) => !node.directive)?.start ?? code.length
  const components = new Set<string>()
  for (const node of nodes) {
    if (
      node.type !== 'ImportDeclaration' ||
      !UI_MODULE.test(String((node.source as EstreeNode).value))
    ) {
      continue
    }
    for (const specifier of node.specifiers as EstreeNode[]) {
      if (
        specifier.type === 'ImportSpecifier' &&
        UI_ELEMENTS.has(propName(specifier.imported as EstreeNode) ?? '')
      ) {
        components.add(String((specifier.local as EstreeNode).name))
      }
    }
  }

  const cssImport = relativeModule(destination, config.cssDirectory)
  const revision = createHash('sha256').update(code).digest('hex').slice(0, 12)
  const creations: BambooCreation[] = []
  for (const node of nodes) {
    if (node.type !== 'JSXOpeningElement') {
      continue
    }
    const name = node.name as EstreeNode
    const tag = propName(name)
    if (!tag || name.type !== 'JSXIdentifier' || (!/^[a-z]/.test(tag) && !components.has(tag))) {
      continue
    }

    const attrs = node.attributes as EstreeNode[]
    if (
      attrs.some(
        (attr) => attr.type !== 'JSXAttribute' || propName(attr.name as EstreeNode) === 'class',
      )
    ) {
      continue
    }

    const classes = attrs.filter((attr) => propName(attr.name as EstreeNode) === 'className')
    if (classes.length > 1) {
      continue
    }
    const classAttribute = classes[0]
    if (classAttribute) {
      const value = classAttribute.value as EstreeNode | null
      // Leave quoted attributes with JSX escapes or whitespace normalization alone.
      if (
        !value ||
        (value.type === 'Literal' && /[&\r\n]/.test(String(value.value))) ||
        (value.type === 'JSXExpressionContainer' &&
          (value.expression as EstreeNode).type === 'JSXEmptyExpression') ||
        styles.some(
          (site) =>
            site.entry.writable &&
            site.call &&
            site.call.start >= value.start &&
            site.call.end <= value.end,
        )
      ) {
        continue
      }
    }

    const binding = `${inline ? CREATED_CSS_BINDING : 'devtoolsStyle_'}${revision}_${node.start}`
    if (code.includes(binding)) {
      continue
    }
    const line = code.slice(0, node.start).split('\n').length
    creations.push({
      entry: {
        id: `${destination}#css:${binding}`,
        kind: 'bamboo',
        file: destination,
        line,
        label: tag,
        properties: [],
        pendingSource: true,
        writable: true,
      },
      template: file,
      original: code,
      binding,
      cssImport,
      companionImport: inline ? undefined : relativeModule(file, destination.slice(0, -3)),
      importAt,
      tagEnd: name.end,
      classAttribute,
    })
  }

  return creations
}

export function addClass(site: BambooCreation, className: string): Edit[] {
  const attr = site.classAttribute
  if (!attr) {
    return [{ start: site.tagEnd, end: site.tagEnd, text: ` className={${className}}` }]
  }

  const value = attr.value as EstreeNode
  if (value.type === 'Literal') {
    return [
      {
        start: attr.start,
        end: attr.end,
        text: `className={[${JSON.stringify(value.value)}, ${className}]}`,
      },
    ]
  }

  return [
    { start: attr.start, end: value.start + 1, text: 'className={[(' },
    { start: value.end - 1, end: value.end, text: `), ${className}]}` },
  ]
}

function styleLiteral(object: BambooStyleObject): string {
  const entries = Object.entries(object).map(([key, value]) => {
    const property = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
    const literal = typeof value === 'object' ? styleLiteral(value) : serializeLiteral(value, "'")
    return `${property}: ${literal}`
  })
  return `{ ${entries.join(', ')} }`
}

export function canAppendBambooStyle(code: string, site: BambooCreation): boolean {
  if (code.includes(site.binding)) {
    return false
  }

  const body = parseSource(code, site.entry.file).body as EstreeNode[]
  return body.some(
    (node) =>
      node.type === 'ImportDeclaration' &&
      node.importKind !== 'type' &&
      (node.source as EstreeNode).value === site.cssImport &&
      (node.specifiers as EstreeNode[]).some(
        (specifier) =>
          specifier.type === 'ImportSpecifier' &&
          specifier.importKind !== 'type' &&
          propName(specifier.imported as EstreeNode) === 'css' &&
          propName(specifier.local as EstreeNode) === 'css',
      ),
  )
}

export function planBambooCreation(site: BambooCreation, draft: StyleDraft) {
  const object = styleLiteral(draftObject([], draft))
  const call = `${site.binding}(${object})`
  const imports = site.companionImport
    ? `import { ${site.binding} } from ${serializeLiteral(site.companionImport, "'")}\n`
    : `import { css as ${site.binding} } from ${serializeLiteral(site.cssImport, "'")}\n`
  const companion = site.companionImport
    ? `\nexport const ${site.binding} = css(${object})\n`
    : undefined
  return {
    jsx: addClass(site, companion ? site.binding : call),
    imports,
    companion,
  }
}
