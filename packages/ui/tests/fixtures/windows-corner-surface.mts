import { readFileSync } from 'node:fs'

export function compileWindowsCornerSurface(
  compile: (name: string, source: string, imports: Record<string, string>) => string,
): string {
  const source = readFileSync(
    new URL('../../src/internal/layout/use-corner-surface.tsrx', import.meta.url),
    'utf8',
  )

  return compile('corner-surface', source, {
    '@octane-xplat/smooth-corners/host': new URL(
      '../../../smooth-corners/src/host.ts',
      import.meta.url,
    ).href,
    '../accessibility/ref-list': new URL('../../src/internal/accessibility/ref-list.ts', import.meta.url)
      .href,
  })
}
