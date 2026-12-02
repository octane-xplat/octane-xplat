/** @jsxImportSource @octane-xplat/jsx/dom */
import { useState } from 'octane'
import { MetalFx } from '@octane-xplat/metal-fx'
import type { ProbeContext } from '../../../tools/probe/context'

function RingFixture(props: { width?: number; paused?: boolean }) @{
  const [count, setCount] = useState(0)

  <>
    <MetalFx
      id="gold-ring"
      preset="gold"
      theme="dark"
      paused={props.paused}
      style={{ width: props.width ?? 140 }}
    >
      <button
        id="ring-test-button"
        style={{ width: '100%', height: 40 }}
        onClick={() => setCount(count + 1)}
      >
        Clicks {count}
      </button>
    </MetalFx>
    <MetalFx id="silver-ring" preset="silver" theme="dark" paused style={{ width: 140 }}>
      <button style={{ width: '100%', height: 40 }}>Details</button>
    </MetalFx>
  </>
}

function canvasFor(id: string): HTMLCanvasElement | null {
  return document.querySelector<HTMLCanvasElement>(`#${id} canvas`)
}

function line(id: string): Uint8Array {
  const canvas = canvasFor(id)!
  const gl = canvas.getContext('webgl')!
  const pixels = new Uint8Array(canvas.width * 4)

  gl.readPixels(0, 0, canvas.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  return pixels
}

export async function run(ctx: ProbeContext) {
  await ctx.mount(RingFixture, { width: 140, paused: true })
  await ctx.waitFor(() =>
    ['gold-ring', 'silver-ring'].every((id) => canvasFor(id)?.style.opacity === '1'),
  )

  const gold = canvasFor('gold-ring')!
  const gl = gold.getContext('webgl')!
  const center = new Uint8Array(4)

  gl.readPixels(gold.width / 2, gold.height / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, center)
  ctx.assert('center is clear', center[3], 0)

  const first = line('gold-ring')

  ctx.assert(
    'ring has coverage',
    first.some((value, i) => i % 4 === 3 && value > 0),
    true,
  )

  const silver = line('silver-ring')

  ctx.assert(
    'palettes are independent',
    first.some((value, i) => value !== silver[i]),
    true,
  )

  const button = document.querySelector<HTMLButtonElement>('#ring-test-button')!
  const rect = button.getBoundingClientRect()
  const hit = document.elementFromPoint(rect.left + 20, rect.top + 1)

  ctx.assert('pointer hit reaches child through overlay', hit === button, true)
  await ctx.press('ring-test-button')
  await ctx.waitFor(() => button.textContent?.includes('Clicks 1'))

  await new Promise((resolve) => setTimeout(resolve, 180))
  ctx.assert('paused frame retained', String(line('gold-ring')) === String(first), true)
  await ctx.mount(RingFixture, { width: 180, paused: true })
  await ctx.waitFor(
    () => canvasFor('gold-ring')?.clientWidth === 180 && line('gold-ring').some(Boolean),
  )

  ctx.assert(
    'resize repaints the ring',
    line('gold-ring').some((value, i) => i % 4 === 3 && value > 0),
    true,
  )

  await ctx.mount(RingFixture, { width: 180, paused: false })
  await ctx.waitFor(() => canvasFor('gold-ring')?.style.opacity === '1')

  const still = String(line('gold-ring'))

  ctx.assert(
    'animation advances',
    await ctx.waitFor(() => String(line('gold-ring')) !== still),
    true,
  )

  const live = canvasFor('gold-ring')!
  const lose = live.getContext('webgl')!.getExtension('WEBGL_lose_context')

  if (lose) {
    lose.loseContext()
    ctx.assert(
      'context loss hides the canvas',
      await ctx.waitFor(() => live.style.opacity === '0'),
      true,
    )

    ctx.assert(
      'static fallback is visible',
      Boolean(document.querySelector('#gold-ring > div.vx-metal-fx-overlay')),
      true,
    )

    const currentButton = document.querySelector<HTMLButtonElement>('#ring-test-button')!
    const box = currentButton.getBoundingClientRect()

    ctx.assert(
      'pointer hit reaches child through static fallback',
      document.elementFromPoint(box.left + 20, box.top + 1) === currentButton,
      true,
    )

    await new Promise((resolve) => setTimeout(resolve, 100))
    lose.restoreContext()
    ctx.assert(
      'restored context repaints',
      await ctx.waitFor(() => live.style.opacity === '1'),
      true,
    )
  }
}
