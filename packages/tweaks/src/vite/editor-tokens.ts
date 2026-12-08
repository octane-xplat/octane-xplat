// The project opts in by importing this JSON in its Bamboo config. Only this
// file is writable from the inspector. Other tokens remain selectable.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { EditorToken, EditorTokens, EditorTokenWrite } from '../protocol.ts'

type Dictionary = Record<string, unknown>

const segment = /^(?!__proto__$|constructor$|prototype$)[a-zA-Z0-9_-]+$/
const isDictionary = (value: unknown): value is Dictionary =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function child(parent: Dictionary, key: string): Dictionary {
  if (!Object.hasOwn(parent, key)) {
    const value: Dictionary = {}
    parent[key] = value
    return value
  }
  const existing = parent[key]
  if (!isDictionary(existing) || Object.hasOwn(existing, 'value')) {
    throw new Error('That name is already used by a token.')
  }
  return existing
}

export function createEditorTokenFile(root: string, file: string) {
  const base = fs.realpathSync(root)
  const target = path.resolve(base, file)
  const relative = path.relative(base, target)
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith('..' + path.sep) ||
    path.isAbsolute(relative) ||
    path.extname(target) !== '.json'
  ) {
    throw new Error('editorTokenFile must be a JSON file inside the project.')
  }

  function read(): Dictionary {
    if (fs.realpathSync(path.dirname(target)) !== path.dirname(target)) {
      throw new Error('editorTokenFile must use a real project directory.')
    }
    if (!fs.existsSync(target)) {
      return {}
    }
    if (fs.lstatSync(target).isSymbolicLink()) {
      throw new Error('editorTokenFile must be a regular project file.')
    }
    const parsed: unknown = JSON.parse(fs.readFileSync(target, 'utf8'))
    if (!isDictionary(parsed)) {
      throw new Error('editorTokenFile must contain a JSON object.')
    }
    return parsed
  }

  function list(): EditorTokens {
    const root = read()
    const result: EditorTokens = { colors: [], fonts: [], canWrite: true }
    function collect(node: unknown, prefix: string[], into: EditorToken[], semantic: boolean) {
      if (!isDictionary(node)) {
        return
      }
      for (const [key, sub] of Object.entries(node)) {
        if (!segment.test(key) || !isDictionary(sub)) {
          continue
        }
        const keys = [...prefix, key]
        const value = sub.value
        const display =
          typeof value === 'string' ? value : isDictionary(value) ? value.base : undefined
        if (typeof display === 'string') {
          into.push({ name: keys.join('.'), value: display, writable: true, semantic })
        } else if (!Object.hasOwn(sub, 'value')) {
          collect(sub, keys, into, semantic)
        }
      }
    }
    for (const section of ['tokens', 'semanticTokens'] as const) {
      const block = root[section]
      if (!isDictionary(block)) {
        continue
      }
      collect(block.colors, [], result.colors, section === 'semanticTokens')
      collect(block.fonts, [], result.fonts, section === 'semanticTokens')
    }
    return result
  }

  function write(edit: EditorTokenWrite, available: EditorTokens) {
    if (
      (edit.category !== 'colors' && edit.category !== 'fonts') ||
      typeof edit.name !== 'string' ||
      typeof edit.value !== 'string' ||
      edit.name.length > 128 ||
      edit.value.length > 512 ||
      !edit.value.trim() ||
      typeof edit.semantic !== 'boolean'
    ) {
      throw new Error('Enter a valid token name and value.')
    }
    const pieces = edit.name.split('.')
    if (pieces.some((piece) => !segment.test(piece))) {
      throw new Error('Use dot-separated token names.')
    }
    if (
      edit.semantic &&
      !available[edit.category].some(
        ({ name, semantic }) =>
          name !== edit.name && !semantic && edit.value === `token(${edit.category}.${name})`,
      )
    ) {
      throw new Error('Choose a literal token as the semantic token’s value.')
    }
    if (
      available[edit.category].some(
        ({ name, semantic, writable }) =>
          name === edit.name && (!writable || Boolean(semantic) !== edit.semantic),
      )
    ) {
      throw new Error('That token is defined in another source.')
    }

    const root = read()
    let parent = child(child(root, edit.semantic ? 'semanticTokens' : 'tokens'), edit.category)
    for (const piece of pieces.slice(0, -1)) {
      parent = child(parent, piece)
    }
    const key = pieces.at(-1)!
    const existing = parent[key]
    if (existing !== undefined && (!isDictionary(existing) || !Object.hasOwn(existing, 'value'))) {
      throw new Error('That name is already used by a token group.')
    }
    const oldValue = isDictionary(existing) ? existing.value : undefined
    const value = edit.semantic
      ? { ...(isDictionary(oldValue) ? oldValue : {}), base: edit.value }
      : edit.value
    parent[key] = { ...(isDictionary(existing) ? existing : {}), value }

    const temp = `${target}.${randomUUID()}.tmp`
    try {
      fs.writeFileSync(temp, JSON.stringify(root, null, 2) + '\n', { flag: 'wx' })
      fs.renameSync(temp, target)
    } finally {
      if (fs.existsSync(temp)) {
        fs.unlinkSync(temp)
      }
    }
  }

  return { list, write }
}
