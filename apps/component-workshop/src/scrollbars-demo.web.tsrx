/** @jsxImportSource @octane-xplat/jsx/dom */
import { ScrollArea } from '@octane-xplat/scrollbars'

const entries = Array.from({ length: 32 }, (_, index) => `Activity entry ${index + 1}`)

export function ScrollbarsDemo() @{
  <ScrollArea height={240} width={320} label="Activity history">
    @for (const entry of entries; key entry) {
      <p style={{ paddingInline: 12 }}>{entry}</p>
    }
  </ScrollArea>
}
