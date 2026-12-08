/** @jsxImportSource @octane-xplat/jsx/dom */
import { IconButton } from '@octane-xplat/ui'
import { useState } from 'octane'

export function FloatingHeader(props: {
  initialEdge?: 'left' | 'right'
  onMove: (edge: 'left' | 'right') => void
  onClose: () => void
}) @{
  const [edge, setEdge] = useState<'left' | 'right'>(props.initialEdge ?? 'right')
  const destination = edge === 'right' ? 'left' : 'right'
  const moveLabel = `Move panel to ${destination} edge`

  <header class="floating-title">
    <strong>DevTools</strong>
    <div class="floating-controls">
      <IconButton
        className="floating-control"
        icon={destination === 'left' ? 'xplat-chevron-left' : 'xplat-chevron-right'}
        label={moveLabel}
        tooltip={moveLabel}
        size="sm"
        variant="ghost"
        onPress={() => {
          props.onMove(destination)
          setEdge(destination)
        }}
      />
      <IconButton
        className="floating-control floating-close"
        icon="xplat-close"
        label="Close panel"
        tooltip="Close panel"
        size="sm"
        variant="ghost"
        onPress={props.onClose}
      />
    </div>
  </header>
}
