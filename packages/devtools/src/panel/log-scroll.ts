/** Reports whether the mounted log viewport is at the end of its block axis. */
export declare function isLogViewportAtEnd(viewport: unknown): boolean

/** Watches viewport movement and resizing until the returned cleanup is called. */
export declare function observeLogViewport(viewport: unknown, update: () => void): () => void
