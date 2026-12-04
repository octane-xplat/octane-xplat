import { extname } from 'node:path'

export function isDeclarationInput(path: string): boolean {
  // TypeScript also recognizes arbitrary-extension declarations such as Card.d.tsrx.ts.
  return /\.d\.(?:[cm]?ts|[^/\\]*\.ts)$/i.test(path)
}

export function isRuntimeCodeTarget(path: string): boolean {
  return (
    (!extname(path) || /\.(?:[cm]?[jt]sx?|tsrx)$/.test(path)) && !isDeclarationInput(path)
  )
}
