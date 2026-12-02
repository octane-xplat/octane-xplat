import type { TextAreaSizingProps } from './text-area-height'

interface AppKitTextAreaSizing {
  setTextAreaSizing(rows: number, autoGrow: boolean, maxRows: number): void
}

export function fitTextArea(
  view: AppKitTextAreaSizing | undefined,
  props: TextAreaSizingProps,
): void {
  const autoGrow = props.autoGrow ?? false
  const rows = props.rows ?? (autoGrow ? 1 : 3)
  view?.setTextAreaSizing(rows, autoGrow, props.maxRows ?? Infinity)
}
