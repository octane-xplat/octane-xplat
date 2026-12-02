import { motionClock, scheduleMotionTimer } from '@octane-xplat/platform/motion-clock'

const interval = 1000 / 15
const subscribers = new Set<(seconds: number) => void>()
let cancel: (() => void) | undefined
let epoch: number | undefined

function tick() {
  cancel = undefined

  const seconds = ringTime()

  // A draw can synchronously update the component and replace its subscription.
  const scheduled = [...subscribers]

  for (const render of scheduled) {
    if (subscribers.has(render)) {
      render(seconds)
    }
  }

  schedule()
}

function schedule() {
  if (!cancel && subscribers.size) {
    cancel = scheduleMotionTimer(tick, interval)
  }
}

export function ringTime(): number {
  const now = motionClock.now()

  epoch ??= now
  return (now - epoch) / 1000
}

export function subscribeToRingClock(render: (seconds: number) => void): () => void {
  subscribers.add(render)
  schedule()
  return () => {
    subscribers.delete(render)
    if (!subscribers.size) {
      cancel?.()
      cancel = undefined
    }
  }
}
