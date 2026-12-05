import type { ProbeContext } from '../../../../../tools/probe/context'

export function keyLabels(ctx: ProbeContext, id: string): string[] {
  return [ctx.inspect(id).text]
}
