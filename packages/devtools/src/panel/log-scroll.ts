/** Reports whether the mounted log viewport is at the end of its block axis. */
export declare function isLogViewportAtEnd(viewport: unknown): boolean

/** Watches viewport movement and resizing until the returned cleanup is called. */
export declare function observeLogViewport(viewport: unknown, update: () => void): () => void

/** Platform-specific pointer modifiers and clipboard shortcut for log rows. */
export declare function logRowInput(
  select: (extend: boolean) => void,
): Pick<import('@octane-xplat/ui').PressableProps, 'onPress' | 'web'>

export declare function bindLogCopy(viewport: unknown, text: () => string | undefined): () => void

/** Reads the scroll viewport’s block offset in platform layout units. */
export declare function panelScrollOffset(viewport: unknown): number

/** Reads a mounted row’s block range relative to the scroll document. */
export declare function logRowRange(
  viewport: unknown,
  row: object | undefined,
): { start: number; end: number } | undefined
