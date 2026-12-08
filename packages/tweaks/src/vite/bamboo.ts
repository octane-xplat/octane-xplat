// Server-side Bamboo compile for preview: a draft-applied object literal →
// { className, css }. @bamboocss/node is an optional peer loaded dynamically
// through its Builder API — absent or failing, the site previews as
// 'unavailable' and Save still works.

import path from 'node:path'
import type { BambooContext } from '@bamboocss/node'
import type { EditorTokens, StyleValue } from '../protocol.ts'
import type { BambooSourceConfig } from './bamboo-create.ts'

export interface BambooCompile {
  className: string
  css: string
}

let ctxPromise: Promise<BambooContext | null> | null = null
let ctxRoot: string | null = null

export function invalidateBambooEditorContext(root: string) {
  if (ctxRoot === root) {
    ctxPromise = null
  }
}

async function getContext(root: string): Promise<BambooContext | null> {
  if (!ctxPromise || ctxRoot !== root) {
    ctxRoot = root
    ctxPromise = import('@bamboocss/node')
      .then(({ loadConfigAndCreateContext }) =>
        loadConfigAndCreateContext({ cwd: root, dev: true }),
      )
      .catch(() => null)
  }

  return ctxPromise
}

export async function bambooSourceConfig(root: string): Promise<BambooSourceConfig | null> {
  const ctx = await getContext(root)
  if (!ctx) {
    return null
  }

  const { sourceMatcher } = await import('@bamboocss/node')
  if (typeof sourceMatcher !== 'function') {
    return null
  }
  const cwd = path.resolve(root, ctx.config.cwd ?? root)
  const cssDirectory = path.relative(
    root,
    path.resolve(cwd, ctx.config.outdir ?? 'styled-system', 'css'),
  )
  const matches = sourceMatcher(ctx.config.include, ctx.config.exclude, cwd)
  return {
    cssDirectory: cssDirectory.split(path.sep).join('/'),
    includes: (file) =>
      matches(path.relative(cwd, path.resolve(root, file)).split(path.sep).join('/')),
  }
}

export async function bambooEditorTokens(root: string): Promise<EditorTokens> {
  const context = await getContext(root)
  const result: EditorTokens = { colors: [], fonts: [] }
  const names = new Set<string>()
  for (const token of context?.tokens?.allTokens ?? []) {
    const [category, ...path] = token.path
    if ((category !== 'colors' && category !== 'fonts') || !path.length) {
      continue
    }
    const name = path.join('.').replace(/\.DEFAULT$/, '')
    const key = `${category}.${name}`
    if (names.has(key)) {
      continue
    }
    const value = typeof token.value === 'string' ? token.value : token.originalValue
    if (typeof value !== 'string' && !Array.isArray(value)) {
      continue
    }
    names.add(key)
    result[category].push({
      name,
      value: Array.isArray(value) ? value.join(', ') : value,
      semantic: token.isConditional,
    })
  }
  return result
}

export interface BambooStyleObject {
  [property: string]: StyleValue | BambooStyleObject
}

function writeProperty(
  object: BambooStyleObject,
  key: string,
  value: StyleValue | BambooStyleObject,
) {
  Object.defineProperty(object, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  })
}

// Rebuild the draft-applied object as a real value: draft set entries merge
// over the site's editable properties, deletes drop them, nested condition
// paths keep their parent shape.
export function draftObject(
  properties: { path: string[]; value: string | number | null; editable: boolean }[],
  draft: { set: Record<string, string | number>; delete: string[] },
): BambooStyleObject {
  const deleted = new Set(draft.delete)
  const root: BambooStyleObject = {}
  function setAt(segs: string[], value: StyleValue) {
    let current = root
    for (const segment of segs.slice(0, -1)) {
      const child = Object.hasOwn(current, segment) ? current[segment] : undefined
      if (typeof child === 'object') {
        current = child
      } else {
        const nested: BambooStyleObject = {}
        writeProperty(current, segment, nested)
        current = nested
      }
    }
    writeProperty(current, segs[segs.length - 1], value)
  }

  for (const p of properties) {
    if (!p.editable || p.value === null || deleted.has(p.path.join('.'))) {
      continue
    }

    setAt(p.path, p.value)
  }

  for (const [key, v] of Object.entries(draft.set)) {
    setAt(key.split('.'), v)
  }

  return root
}

// Compile a site ({properties, draft}) into { className, css } entirely in
// memory: clone the encoder, processAtomic the draft object, collect atomic
// classes through a decoder clone, and emit the sheet from a fresh decoder.
export async function compileBambooObject(
  root: string,
  site: {
    properties: { path: string[]; value: string | number | null; editable: boolean }[]
    draft: { set: Record<string, string | number>; delete: string[] }
  },
): Promise<BambooCompile | null> {
  const ctx = await getContext(root)

  if (!ctx) {
    return null
  }

  try {
    const enc = ctx.encoder.clone()

    enc.processAtomic(draftObject(site.properties, site.draft))

    const dec = ctx.decoder.clone()

    dec.collectAtomic(enc)

    // decoder gives raw atomic names without condition prefixes; the exact
    // static-class string comes from the context's own utility map.
    const flat = draftObject(site.properties, site.draft)
    const names: string[] = []
    const walk = (obj: Record<string, unknown>, cond: string[]) => {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object') {
          walk(v as Record<string, unknown>, [...cond, k])
        } else if (ctx.utility?.getClassName) {
          const cls = ctx.utility.getClassName(k, String(v))

          if (cls) {
            names.push(cond.length ? `${cond.join(':')}:${cls}` : cls)
          }
        }
      }
    }

    walk(flat, [])

    const className = names.join(' ')
    const sheet = ctx.createSheet()

    sheet.processDecoder(dec)

    const css = sheet.toCss()

    return className ? { className, css } : null
  } catch {
    return null
  }
}
