import { readFileSync } from 'node:fs'

export function compileWindowsCornerSurface(
  compile: (name: string, source: string, imports: Record<string, string>) => string,
): string {
  const source = readFileSync(
    new URL('../../src/internal/layout/use-corner-surface.tsrx', import.meta.url),
    'utf8',
  )

  const host = readFileSync(
    new URL('../../src/components/layout/smooth-corners/host.tsrx', import.meta.url),
    'utf8',
  )

  return compile('corner-surface', source, {
    '../../components/layout/smooth-corners/host.tsrx': compile('corner-host', host, {}),
    '../accessibility/ref-list': new URL('../../src/internal/accessibility/ref-list.ts', import.meta.url)
      .href,
  })
}
