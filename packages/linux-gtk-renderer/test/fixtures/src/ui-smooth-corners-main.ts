import '@octane-xplat/ui/theme/tokens.css'
import '@octane-xplat/ui/theme/chrome.css'
import Gtk from 'gi://Gtk?version=4.0'
import Gsk from 'gi://Gsk?version=4.0'
import GLib from 'gi://GLib'
import { createGtkRoot } from '@octane-xplat/linux-gtk'
import { App } from './ui-smooth-corners.gtk.tsrx'
import './ui-smooth-corners.css'

Gtk.init()

const host = new Gtk.Box()
const window = new Gtk.Window({ child: host, title: 'Octane GTK Smooth Corners test', decorated: false })
const { root, container } = createGtkRoot(host, {
  onUncaughtError(error) {
    throw error
  },
})
const loop = GLib.MainLoop.new(null, false)
let failure: unknown
let checks = 0
function check(name: string, pass: boolean) {
  if (!pass) {
    throw new Error(name)
  }
  checks++
}

function widget(id: string) {
  return [...container.nodes.values()].find((node) => node.props.id === id)!.view!
}

function frame() {
  return new Promise<void>((resolve) =>
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 70, () => {
      resolve()
      return false
    }),
  )
}

// The projected GI binding rejects Gsk.RenderNode. Call the pinned runtime's
// same underlying C API for fixture-only reads. No live rendered pixels.
const native = globalThis
const ownedSnapshots = []
function renderTree(view: Gtk.Widget) {
  const snapshot = new Gtk.Snapshot()
  view.vfunc_snapshot(snapshot)
  if (typeof native.gtk_snapshot_to_node !== 'function') {
    return snapshot.to_node()
  }
  const node = native.gtk_snapshot_to_node(snapshot.__native)
  if (node) {ownedSnapshots.push(node)}
  return readNode(node)
}

function readNode(node) {
  if (!node) {return null}
  const type = native.gsk_render_node_get_node_type(node)
  const { CONTAINER_NODE, FILL_NODE, STROKE_NODE, BLUR_NODE, CLIP_NODE, TRANSFORM_NODE } = Gsk.RenderNodeType
  const prefix = {
    [FILL_NODE]: 'fill', [STROKE_NODE]: 'stroke', [BLUR_NODE]: 'blur',
    [CLIP_NODE]: 'clip', [TRANSFORM_NODE]: 'transform',
  }[type]
  return {
    get_node_type: () => type,
    get_n_children: () => native.gsk_container_node_get_n_children(node),
    get_child: type === CONTAINER_NODE
      ? (i) => readNode(native.gsk_container_node_get_child(node, i))
      : prefix ? () => readNode(native['gsk_' + prefix + '_node_get_child'](node)) : undefined,
    get_color() {
      const color = native.gsk_color_node_get_color(node)
      return 'green' in color ? color : new interop.Reference(native._GdkRGBA, color).value
    },
    get_stroke: () => ({
      get_line_width: () => native.gsk_stroke_get_line_width(native.gsk_stroke_node_get_stroke(node)),
    }),
    get_bounds() {
      const bounds = new native._graphene_rect_t()
      native.gsk_render_node_get_bounds(node, bounds)
      return bounds
    },
  }
}

function nodesBelow(node, parents: number[] = []): { node: any; parents: number[] }[] {
  if (!node) {
    return []
  }
  const type = node.get_node_type()
  const next = [...parents, type]
  const children = type === Gsk.RenderNodeType.CONTAINER_NODE
    ? Array.from({ length: node.get_n_children() }, (_, index) => node.get_child(index))
    : node.get_child ? [node.get_child()] : []
  return [{ node, parents }, ...children.flatMap((child) => nodesBelow(child, next))]
}

function inspect(view: Gtk.Widget, overflow: 'visible' | 'hidden' | 'clip', gradient: boolean) {
  const { FILL_NODE, STROKE_NODE, BLUR_NODE, LINEAR_GRADIENT_NODE, COLOR_NODE, CLIP_NODE } = Gsk.RenderNodeType
  const tree = nodesBelow(renderTree(view))
  const has = (type: number) => tree.some(({ node }) => node.get_node_type() === type)
  check('Mason fill node clips the authored surface', has(FILL_NODE))
  check('Mason stroke paints the authored border', has(STROKE_NODE))
  check('GSK paints a blurred shadow', has(BLUR_NODE))
  if (gradient) {
    check('authored GTK gradient survives shaping', has(LINEAR_GRADIENT_NODE))
  }

  const child = tree.find(({ node }) => {
    if (node.get_node_type() !== COLOR_NODE) {
      return false
    }
    const color = node.get_color()
    return color.green === 1 && color.red === 0 && color.blue === 0
  })
  check('the child renders', child !== undefined)
  check('only hidden overflow clips the child to the curve', child!.parents.includes(FILL_NODE) === (overflow === 'hidden'))
  if (overflow === 'clip') {
    check('clip overflow bounds the child to the padding rectangle', child!.parents.includes(CLIP_NODE))
    check('the outer shadow stays outside the rectangular clip', tree.some(
      ({ node, parents }) => node.get_node_type() === BLUR_NODE && !parents.includes(CLIP_NODE),
    ))
  }
}

async function run() {
  root.render(App, { overflow: 'visible', enabled: true })
  window.present()
  await frame()

  const primitive = widget('primitive')
  const standalone = widget('standalone')
  const pill = widget('pill')
  const viewport = widget('scroller')
  check('the scroll primitive keeps a native Gtk.ScrolledWindow', viewport instanceof Gtk.ScrolledWindow)
  const scroll = viewport.get_vadjustment()
  const range = scroll.get_upper() - scroll.get_page_size()
  check('the viewport measures its real scroll range', range > 80)
  inspect(viewport, 'visible', false)
  scroll.set_value(27)
  await frame()
  check('the native viewport can scroll while shaped', scroll.get_value() === 27)
  inspect(primitive, 'visible', true)
  inspect(standalone, 'visible', false)
  const shadowColor = nodesBelow(renderTree(standalone)).find(({ node, parents }) => {
    if (
      node.get_node_type() !== Gsk.RenderNodeType.COLOR_NODE ||
      !parents.includes(Gsk.RenderNodeType.BLUR_NODE)
    ) {
      return false
    }
    const color = node.get_color()
    return color.red === 0 && color.green === 0 && color.blue === 0
  })?.node.get_color()
  check(
    'standalone shadow multiplies color alpha by opacity once',
    Math.abs((shadowColor?.alpha ?? 0) - 0.3) < 0.001,
  )
  check('the pill button paints a Mason shape', nodesBelow(renderTree(pill)).some(
    ({ node }) => node.get_node_type() === Gsk.RenderNodeType.FILL_NODE,
  ))
  check('idle pill has no authored focus stroke', !nodesBelow(renderTree(pill)).some(
    ({ node }) => node.get_node_type() === Gsk.RenderNodeType.STROKE_NODE,
  ))
  window.set_focus_visible(true)
  check('a pill button accepts focus', pill.grab_focus())
  await frame()
  const focusStroke = nodesBelow(renderTree(pill)).find(({ node }) =>
    node.get_node_type() === Gsk.RenderNodeType.STROKE_NODE &&
    node.get_child().get_node_type() === Gsk.RenderNodeType.COLOR_NODE &&
    node.get_child().get_color().red === 1,
  )
  check('focus-visible paints the authored focus ring', focusStroke !== undefined)
  check('the focus stroke uses the requested width', focusStroke!.node.get_stroke().get_line_width() === 3)
  check('the focus stroke stays outside the child clip', !focusStroke!.parents.includes(Gsk.RenderNodeType.FILL_NODE))
  check('the focus stroke extends beyond the pill', focusStroke!.node.get_bounds().size.width > pill.get_width())
  check('visible overflow accepts edge picking', primitive.pick(1, 1, Gtk.PickFlags.DEFAULT) === widget('primitive-child'))

  root.render(App, { overflow: 'hidden', enabled: true })
  await frame()
  check('overflow updates preserve GTK widget identity', widget('primitive') === primitive && widget('standalone') === standalone)
  inspect(primitive, 'hidden', true)
  inspect(standalone, 'hidden', false)
  inspect(viewport, 'hidden', false)
  check('hiding overflow retains the scrolled widget and its adjustment',
    widget('scroller') === viewport && viewport.get_vadjustment() === scroll)
  check('hiding overflow preserves the scroll offset and range',
    scroll.get_value() === 27 && scroll.get_upper() - scroll.get_page_size() === range)
  scroll.set_value(42)
  await frame()
  check('a shaped hidden viewport still scrolls', scroll.get_value() === 42)
  check('the path excludes the primitive corner', !primitive.contains(1, 1))
  check('GTK picking reaches the child at the center', primitive.pick(80, 24, Gtk.PickFlags.DEFAULT) === widget('primitive-child'))

  const osInput = GLib.getenv('GTK_SMOOTH_CORNERS_OS') === '1'
  if (osInput) {
    const [measured, bounds] = viewport.compute_bounds(window)
    check('the shaped scroller has native window coordinates', measured)
    print('GTK_SMOOTH_CORNERS_READY ' + JSON.stringify({
      x: bounds.origin.x + bounds.size.width / 2,
      y: bounds.origin.y + bounds.size.height / 2,
      scroll: 1,
    }))
    for (let attempt = 0; attempt < 55 && scroll.get_value() <= 42; attempt++) {
      await frame()
    }
    check('actual X11 wheel input scrolls the shaped hidden viewport', scroll.get_value() > 42)
    for (let index = 0; index < 8; index++) {
      await frame()
    }
  }
  const settledOffset = scroll.get_value()

  root.render(App, { overflow: 'clip', enabled: true })
  await frame()
  inspect(primitive, 'clip', true)
  inspect(standalone, 'clip', false)
  check('rectangular clipping preserves GTK widget identity', widget('primitive') === primitive && widget('standalone') === standalone)
  check('rectangular clipping keeps the curved cutaway in the host bounds', primitive.contains(1, 1))

  root.render(App, { overflow: 'visible', enabled: false })
  await frame()
  check('removing corners preserves GTK widget identity', widget('primitive') === primitive)
  check('removing corners restores native paint ownership', !nodesBelow(renderTree(primitive)).some(
    ({ node }) => node.get_node_type() === Gsk.RenderNodeType.FILL_NODE,
  ))
  check('removing corners retains the scroller and its scroll state',
    widget('scroller') === viewport && viewport.get_vadjustment() === scroll &&
    scroll.get_value() === settledOffset && scroll.get_upper() - scroll.get_page_size() === range)
  check('removing corners restores rectangular picking', primitive.pick(1, 1, Gtk.PickFlags.DEFAULT) === widget('primitive-child'))
  root.unmount()
  window.close()
  for (const node of ownedSnapshots) {native.gsk_render_node_unref(node)}
  print('GTK_SMOOTH_CORNERS ' + JSON.stringify({
    checks,
    osInput,
    gtk: [Gtk.get_major_version(), Gtk.get_minor_version(), Gtk.get_micro_version()].join('.'),
  }))
}

GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
  void run().then(() => loop.quit(), (error) => {
    failure = error
    loop.quit()
  })
  return false
})
loop.run()
if (failure) {
  throw failure
}
