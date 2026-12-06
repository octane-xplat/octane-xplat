/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import { Button, ScrollableArea, Spinner, View } from '@octane-xplat/ui'
import { runMacOSApp } from '@octane-xplat/macos-appkit/host'
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import './sticky-flex-resize.css'

let setGenerating: (value: boolean) => void

function StickyFlexResize() @{
  const [generating, updateGenerating] = useState(false)
  setGenerating = updateGenerating

  <ScrollableArea className="probe-scroll">
    <View className="probe-root">
      <View className="probe-content" />
      <View className="probe-dock">
        <View id="probe-toolbar" className="probe-toolbar">
          <View className="probe-field" />
          <View id="probe-settings" className="probe-settings" />
          <View id="probe-actions" className="probe-actions">
            @if (generating) {
              <View id="probe-stop-group" className="probe-stop-group">
                <View id="probe-status" className="probe-status">
                  <Spinner busy />
                </View>
                <Button id="probe-stop" className="probe-stop" label="Stop generating" />
              </View>
            } @else {
              <View className="probe-stop-group">
                <View className="probe-status" />
                <Button className="probe-stop" label="Review actions" />
              </View>
            }
          </View>
        </View>
      </View>
    </View>
  </ScrollableArea>
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const modes = [
  'stable-narrow',
  'mount-before-resize',
  'mount-after-resize',
  'mount-after-delay',
] as const

const targets = {
  toolbar: 'probe-toolbar',
  actions: 'probe-actions',
  group: 'probe-stop-group',
  status: 'probe-status',
  stop: 'probe-stop',
}

runMacOSApp(
  { title: 'Sticky flex resize', size: { width: 1100, height: 760 } },
  ({ app, window, contentView, root }) => {
    root.render(StickyFlexResize, {})
    async function run() {
      await wait(750)
      const surface = createLayoutSurface(contentView)
      const results = []
      for (const mode of modes) {
        setGenerating(false)
        const startsNarrow = mode === 'stable-narrow'
        window.setContentSize({
          width: startsNarrow ? 390 : 1440,
          height: startsNarrow ? 760 : 900,
        })
        await wait(450)
        const { width: startingWidth, height: startingHeight } = contentView.bounds.size

        // Keep resize and state change in the same JS turn except in the delayed control.
        if (mode === 'mount-before-resize') setGenerating(true)
        window.setContentSize({ width: 390, height: 760 })
        if (mode === 'mount-after-delay') await wait(40)
        if (mode !== 'mount-before-resize') setGenerating(true)
        await wait(600)

        const { profile, issues, nodes } = await measureLayout(surface, {
          scenario: 'sticky-flex-resize',
          checkpoint: mode,
          fixture: 'sticky-flex-resize',
          source: { revision: 'worktree', build: 'background AppKit fixture' },
          contentSize: { width: 390, height: 760 },
          targets,
          facets: ['frame'],
        })
        const frames = Object.fromEntries(
          Object.entries(nodes).map(([id, node]) => [id, node.reading.frame]),
        )
        results.push({
          mode,
          active: app.active,
          startingSize: { width: startingWidth, height: startingHeight },
          size: profile?.contentSize,
          issues,
          frames,
        })
      }
      console.log('STICKY_FLEX_RESIZE ' + JSON.stringify(results))
    }

    void run()
      .catch((error) => console.error('STICKY_FLEX_RESIZE_ERROR', String(error)))
      .finally(() => window.close())
  },
)
