/** @jsxImportSource @octane-xplat/jsx/dom */
// @vitest-environment jsdom
import { act, createRoot } from 'octane'
import { expect, test, vi } from 'vitest'
import { Canvas2D } from './Canvas2D.web.tsrx'
import type { Canvas2DSurface } from './props-2d'

test('renders each submitted frame in order and retires the surface on detach', () => {
  const context = {
    arc: vi.fn(),
    beginPath: vi.fn(),
    clearRect: vi.fn(),
    fill: vi.fn(),
    lineTo: vi.fn(),
    moveTo: vi.fn(),
    setTransform: vi.fn(),
    stroke: vi.fn(),
  }

  const mockContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')

  mockContext.mockReturnValue(context as unknown as CanvasRenderingContext2D)

  const ratio = vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
  const onReady = vi.fn<(surface: Canvas2DSurface | null) => void>()
  const host = document.createElement('div')
  const root = createRoot(host)

  try {
    act(() => root.render(<Canvas2D width={64} height={20} onReady={onReady} />))

    const surface = onReady.mock.calls[0][0]!

    surface.present([
      { kind: 'line', x1: 1, y1: 2, x2: 5, y2: 6, width: 1, color: [0, 0, 0, 0.5] },
      { kind: 'circle', x: 5, y: 6, radius: 2, color: [0.5, 0.5, 0.5, 1] },
    ])

    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 64, 20)
    expect(context.stroke.mock.invocationCallOrder[0]).toBeLessThan(
      context.fill.mock.invocationCallOrder[0],
    )

    expect(context.arc).toHaveBeenCalledWith(5, 6, 2, 0, Math.PI * 2)

    act(() => root.render(null))
    expect(onReady).toHaveBeenLastCalledWith(null)
    surface.present([])
    expect(context.clearRect).toHaveBeenCalledTimes(1)
  } finally {
    act(() => root.unmount())
    ratio.mockRestore()
    mockContext.mockRestore()
  }
})
