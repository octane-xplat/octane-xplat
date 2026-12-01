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
const window = new Gtk.Window({ child: host })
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
  if (node) ownedSnapshots.push(node)
  return readNode(node)
}

function readNode(node) {
  if (!node) return null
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
  inspect(primitive, 'visible', true)
  inspect(standalone, 'visible', false)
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
  check('the path excludes the primitive corner', !primitive.contains(1, 1))
  check('GTK picking reaches the child at the center', primitive.pick(80, 24, Gtk.PickFlags.DEFAULT) === widget('primitive-child'))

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
  check('removing corners restores rectangular picking', primitive.pick(1, 1, Gtk.PickFlags.DEFAULT) === widget('primitive-child'))
  root.unmount()
  window.close()
  for (const node of ownedSnapshots) native.gsk_render_node_unref(node)
  print('GTK_SMOOTH_CORNERS ' + JSON.stringify({
    checks,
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
