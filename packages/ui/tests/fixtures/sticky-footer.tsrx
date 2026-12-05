/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { Button, ScrollableArea, View, type ScrollableAreaHandle } from '@octane-xplat/ui'
import type { ProbeContext } from '../../../../tools/probe/context'
import './sticky-footer.css'

let viewport: ScrollableAreaHandle | null = null
let setSticky: (sticky: boolean) => void
let setHeight: (height: number) => void

function bindViewport(handle: ScrollableAreaHandle | null) {
  viewport = handle
}

export default function StickyFooter() {
  const [sticky, toggleSticky] = useState(true)
  const [height, resize] = useState(644)
  setSticky = toggleSticky
  setHeight = resize

  return (
    <View className="sticky-fixture-stage">
      <ScrollableArea
        id="viewport"
        axis="block"
        width={840}
        height={height}
        ref={bindViewport}
      >
        <View className="sticky-fixture-spacer" />
        <View className="sticky-fixture-section" id="section">
          <View className="sticky-fixture-rows" />
          <View
            id="footer"
            className={['sticky-fixture-footer', !sticky && 'sticky-fixture-static']}
          >
            <Button id="footer-button" accessibilityLabel="Save list">
              Save list
            </Button>
          </View>
          <View id="marker" className="sticky-fixture-marker" />
        </View>
        <View className="sticky-fixture-tail" />
      </ScrollableArea>
    </View>
  )
}

export async function run(ctx: ProbeContext) {
  const footer = await ctx.waitFor(() => ctx.find('footer'))
  const button = await ctx.waitFor(() => ctx.find('footer-button'))
  await ctx.waitFor(() => viewport && ctx.inspect('marker').frame?.height === 40)

  const frame = (id: string) => {
    const reading = ctx.inspect(id)
    return (ctx.target === 'macos' ? reading.rootFrame : reading.frame)!
  }
  const near = (a: number, b: number) => Math.abs(a - b) <= 1
  const read = () => {
    const view = ctx.find('viewport')
    const appkit = ctx.target === 'macos'
    const clipHeight = appkit ? Number(view.contentView.bounds.size.height) : view.clientHeight
    const contentHeight = appkit ? Number(view.documentView.frame.size.height) : view.scrollHeight
    const raw = appkit ? Number(view.contentView.bounds.origin.y) : view.scrollTop
    const offset = appkit && !view.documentView.flipped ? contentHeight - clipHeight - raw : raw
    const clipTop = frame('viewport').y
    const marker = frame('marker')
    const section = frame('section')
    const actual = frame('footer')

    return { clipHeight, contentHeight, offset, clipTop, marker, section, actual }
  }
  const scroll = async (offset: number) => {
    viewport!.scrollToOffset({ block: offset })
    await ctx.waitFor(() => near(read().offset, offset))
  }
  const failures: string[] = []
  const check = async (name: string, expectedY: number) => {
    // AppKit coalesces clip notifications and layout before placing the footer.
    await ctx
      .waitFor(
        () => {
          const sample = read()
          return near(sample.actual.y - sample.clipTop, expectedY)
        },
        { timeout: 500 },
      )
      .catch(() => undefined)
    const sample = read()
    ctx.record(name, { ...sample, expectedY })
    if (!near(sample.actual.y - sample.clipTop, expectedY)) failures.push(name + ' footer y')
    if (
      !near(sample.actual.x, 142) ||
      !near(sample.actual.width, 816) ||
      !near(sample.actual.height, 37)
    ) {
      failures.push(name + ' footer frame')
    }
    if (!near(sample.marker.y - sample.clipTop + sample.offset, 1014)) {
      failures.push(name + ' flow slot')
    }
    if (!near(sample.contentHeight, 1194)) failures.push(name + ' document extent')
    if (ctx.find('footer') !== footer || ctx.find('footer-button') !== button) {
      failures.push(name + ' footer and control identity')
    }
  }

  await scroll(0)
  await check('pinned', 597)
  await scroll(200)
  await check('mid-scroll', 597)
  await scroll(500)
  await check('natural', 477)
  await scroll(0)
  await check('pinned-again', 597)
  setHeight(600)
  await ctx.waitFor(() => near(read().clipHeight, 600))
  await scroll(0)
  await check('resize', 553)
  setHeight(550)
  await ctx.waitFor(() => near(read().clipHeight, 550))
  await scroll(0)
  await check('section-clamp', 520)
  setSticky(false)
  await check('cleared', 977)
  ctx.assert('sticky geometry differences', failures.join(', '), '')
}
