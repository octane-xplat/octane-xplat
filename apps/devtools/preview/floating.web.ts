if (import.meta.env.DEV && import.meta.env.MODE === 'floating') {
  let disposed = false
  let cleanup: (() => void) | undefined

  import.meta.hot?.dispose(() => {
    disposed = true
    cleanup?.()
  })

  void import('./Floating.web.tsrx').then(({ preloadFloatingDevtools }) => {
    if (!disposed) {
      cleanup = preloadFloatingDevtools()
    }
  })
}
