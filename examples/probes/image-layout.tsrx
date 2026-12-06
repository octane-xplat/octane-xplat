/** @jsxImportSource @octane-xplat/jsx */
import { createLayoutSurface, measureLayout } from '@octane-xplat/platform/layout-testing'
import { Image, View } from '@octane-xplat/ui'
import type { ProbeContext } from '../../tools/probe/context'

// Solid grayscale PNGs, embedded to keep decoding independent of network and packaging.
const png = {
  portrait:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAWgAAALQAQAAAACV79f9AAAAN0lEQVR42u3BMQEAAADCoPVPbQo/oAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvgaBYAABXrcrmgAAAABJRU5ErkJggg==',
  landscape:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAlgAAAGQAQAAAABaTiM1AAAANElEQVR42u3BAQ0AAADCoPdPbQ8HFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjwZ2wAABTwrGEAAAAABJRU5ErkJggg==',
  square:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQAQAAAACoxAthAAAAKklEQVR42u3BMQEAAADCoPVP7W8GoAAAAAAAAAAAAAAAAAAAAAAAAACAN0+wAAGUQRhcAAAAAElFTkSuQmCC',
  small:
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAABQAQAAAAD64IwkAAAAEklEQVR42mNgGAWjYBSMgpEJAAUAAAEFu6vEAAAAAElFTkSuQmCC',
}

const caps = { maxWidth: '100%', maxHeight: 224 }
const cases = [
  { id: 'portrait', src: png.portrait, style: caps, expected: [112, 224] },
  { id: 'landscape', src: png.landscape, style: caps, expected: [288, 192] },
  { id: 'square', src: png.square, style: caps, expected: [224, 224] },
  { id: 'small', src: png.small, style: {}, expected: [120, 80] },
  { id: 'fixed', src: png.portrait, style: { width: 112, height: 224 }, expected: [112, 224] },
  { id: 'width-cap', src: png.landscape, style: { maxWidth: '50%' }, expected: [144, 96] },
  { id: 'height-cap', src: png.landscape, style: { maxHeight: 224 }, expected: [336, 224] },
  { id: 'uncapped', src: png.landscape, style: {}, expected: [600, 400] },
]

const contentSize = { width: 1100, height: 760 }
const columnWidth = 288
const captionHeight = 18

export default function ImageLayout() @{
  <View
    id="image-layout"
    style={{
      display: 'flex',
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      alignContent: 'flex-start',
    }}
  >
    @for (const test of cases; key test.id) {
      <View
        id={test.id + '-column'}
        style={{ display: 'flex', flexDirection: 'column', width: columnWidth }}
      >
        <Image
          id={test.id + '-image'}
          src={test.src}
          contentFit="contain"
          style={{
            alignSelf: 'flex-start',
            width: 'auto',
            ...test.style,
          }}
        />
        <View id={test.id + '-caption'} style={{ height: captionHeight }} />
      </View>
    }
  </View>
}

export async function run(ctx: ProbeContext) {
  const root = await ctx.waitFor(() => ctx.find('image-layout'))
  const prefix = ctx.target === 'web' ? '#' : ''
  const targets = Object.fromEntries(
    cases.flatMap(({ id }) =>
      ['column', 'image', 'caption'].map((part) => [id + '-' + part, prefix + id + '-' + part]),
    ),
  )

  const snapshot = await measureLayout(createLayoutSurface(root), {
    scenario: 'image-layout',
    checkpoint: 'decoded',
    fixture: 'capped-image-column',
    contentSize,
    source: { revision: 'local-probe-worktree', build: ctx.runId },
    targets,
    facets: ['frame'],
  })

  ctx.record('layout', snapshot)
  ctx.assert('all frames available', snapshot.issues.length, 0)

  for (const {
    id,
    expected: [width, height],
  } of cases) {
    const column = snapshot.nodes[id + '-column']?.reading.frame
    const image = snapshot.nodes[id + '-image']?.reading.frame
    const caption = snapshot.nodes[id + '-caption']?.reading.frame

    ctx.assert(id + ' column width', column?.width, columnWidth)
    ctx.assert(id + ' column height', column?.height, height + captionHeight)
    ctx.assert(id + ' image width', image?.width, width)
    ctx.assert(id + ' image height', image?.height, height)
    ctx.assert(id + ' image left', image?.x, column?.x)
    ctx.assert(id + ' caption offset', caption && image && caption.y - image.y, height)
  }
}
