import { useEffect, useMemo, useState } from 'octane'
import type { OrbVisibility } from './visibility.tsrx'

interface Widget {
  get_mapped(): boolean
  connect(signal: 'map' | 'unmap', callback: () => void): number
  disconnect(id: number): void
}

function isWidget(value: unknown): value is Widget {
  return typeof value === 'object' && value !== null && 'get_mapped' in value
}

export function useOrbVisibility(): OrbVisibility {
  const [widget, setWidget] = useState<Widget | null>(null)
  const [visible, setVisible] = useState(false)
  const ref = useMemo(() => (value: unknown) => setWidget(isWidget(value) ? value : null), [])

  useEffect(() => {
    if (!widget) {
      return
    }

    const update = () => setVisible(widget.get_mapped())
    const mapped = widget.connect('map', update)
    const unmapped = widget.connect('unmap', update)

    update()
    return () => {
      widget.disconnect(mapped)
      widget.disconnect(unmapped)
    }
  }, [widget])

  return { ref, visible }
}
