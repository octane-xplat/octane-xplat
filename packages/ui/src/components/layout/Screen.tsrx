/** @jsxImportSource @octane-xplat/jsx */
import { useCornerSurface } from '../../internal/layout/use-corner-surface.tsrx'
import { mergeStyle } from '../../internal/layout/style-merge'
import type { ScreenProps } from '../../props'
import { applyEscapeProps } from '@octane-xplat/lib/escape-props'
import { prepareUIHost, applyUIHostModifiers } from '../../internal/platform/ui-host-props'
import { registerRootLayout, unregisterRootLayout } from './root-layout'
import { attachTapToBlur } from '../../internal/keyboard/tap-to-blur'
import { useCallback, useRef } from 'octane'

// The screen shell is a RootLayout so RootLayout.open() can layer overlays
// over it (decision #22). Self-registers on loaded/unloaded — overlay and
// sheet services mount on the most recently mounted shell (topRootLayout).
// Both hosts use their assigned bounds without native safe-area adjustment.
// SafeArea owns padding; UIKit insets can still be stale on the first layout.
// Children go in a single inner column flexbox: RootLayout gives EVERY
// direct child the full root bounds — siblings stack in document order and
// a later sibling's invisible area eats taps meant for earlier ones
// (measured: pushed demo pages' header Row got the full 670pt root height,
// dead under the content View's overlap). One inner child = one bounds slot.
/**
 * Route-level container providing the screen's safe-area/status context. Import from `@octane-xplat/ui`.
 *
 * @see ScreenProps, SafeAreaProps.
 */
export function Screen(props: ScreenProps): unknown @{
  const cornerSurface = useCornerSurface(props.corners)

  // A stable ref identity keeps the renderer from re-invoking it per render;
  // the view-identity guard still covers swaps, and null detaches on unmount —
  // attachTapToBlur's returned cleanup owns the iOS ref-counted recognizer.
  const tapBlur = useRef<{ view: any; detach: () => void } | undefined>(undefined)
  const bindTapBlur = useCallback((v: any) => {
    if (v === tapBlur.current?.view) {
      return
    }

    tapBlur.current?.detach()
    tapBlur.current = v ? { view: v, detach: attachTapToBlur(v) } : undefined
  }, [])

  <rootlayout
    iosIgnoreSafeArea={true}
    className="vx-screen-shell"
    id={props.id}
    ref={(v: any) => void (prepareUIHost(v), applyEscapeProps(v, props), applyUIHostModifiers(v, props))}
    onLoaded={(e: any) => registerRootLayout(e.object)}
    onUnloaded={(e: any) => unregisterRootLayout(e.object)}
  >
    <masonview
      iosIgnoreSafeArea={true}
      className={[cornerSurface.className, 'vx-screen-content', props.className]}
      style={mergeStyle({ display: 'flex' }, props.style)}
      ref={cornerSurface.withRef(bindTapBlur)}
    >
      {props.children}
    </masonview>
  </rootlayout>
}
