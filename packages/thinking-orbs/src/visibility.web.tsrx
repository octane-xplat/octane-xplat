import { useEffect, useMemo, useState } from 'octane'
import type { OrbVisibility } from './visibility.tsrx'

export function useOrbVisibility(): OrbVisibility {
  const [element, setElement] = useState<Element | null>(null)
  const [intersecting, setIntersecting] = useState(true)
  const [active, setActive] = useState(true)
  const ref = useMemo(
    () => (value: unknown) => setElement(value instanceof Element ? value : null),
    [],
  )

  useEffect(() => {
    const update = () => setActive(document.visibilityState !== 'hidden')

    document.addEventListener('visibilitychange', update)
    update()
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  useEffect(() => {
    if (!element || typeof IntersectionObserver !== 'function') {
      return
    }

    const observer = new IntersectionObserver(([entry]) => setIntersecting(entry.isIntersecting))

    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return { ref, visible: active && intersecting }
}
