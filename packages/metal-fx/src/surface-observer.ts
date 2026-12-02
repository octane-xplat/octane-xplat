export interface SurfaceObserver {
  visibility(visible: boolean): void
  context(available: boolean): void
}
