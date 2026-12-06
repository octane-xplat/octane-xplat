import { useRef, useState } from 'octane'
import { Button, Popover, Text } from '@octane-xplat/ui'

export function AnchoredPopover() {
  // 1. Keep a reference to the button so the popover can measure it.
  const anchor = useRef(null)
  const [open, setOpen] = useState(false)

  // 2. Open below the button with a gap, a sideways shift, and room at the edges.
  return (
    <>
      <Button ref={anchor} onPress={() => setOpen(!open)}>
        Trip details
      </Button>
      <Popover
        anchor={anchor}
        open={open}
        onDismiss={() => setOpen(false)}
        placement="bottom"
        alignment="start"
        offset={6}
        crossOffset={8}
        containerPadding={8}
      >
        <Text>Leave at 9:00 AM</Text>
      </Popover>
    </>
  )
}
