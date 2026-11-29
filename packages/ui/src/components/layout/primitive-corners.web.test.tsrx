/** @jsxImportSource @octane-xplat/jsx/dom */
import { act, createRoot } from 'octane'
import { expect, it, vi } from 'vitest'
import { Button } from '../actions/Button.web.tsrx'
import { Card } from '../actions/Card.web.tsrx'
import { View } from './View.web.tsrx'
import type { ViewProps } from '../../props'

it('updates and clears the curve on each existing host and keeps the caller ref attached', () => {
  let width = 120
  const widthMock = vi
    .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
    .mockImplementation(() => width)

  const heightMock = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60)
  const node = document.createElement('div')

  document.body.append(node)

  const root = createRoot(node)
  const ref = vi.fn()
  const property = '--vx-corner-host-path'
  const clipPath = 'inset(1px)'

  function Fixture({ corners }: Pick<ViewProps, 'corners'>) {
    return (
      <div>
        <View id="corner-view" ref={ref} corners={corners} style={{ clipPath }} />
        <Button id="corner-button" corners={corners} label="Save" />
        <Card id="corner-card" corners={corners} />
      </div>
    )
  }

  try {
    act(() => root.render(<Fixture corners={12} />))

    const hosts = [...node.querySelectorAll<HTMLElement>('[id^="corner-"]')]

    expect(hosts.map((host) => host.tagName)).toEqual(['DIV', 'BUTTON', 'DIV'])

    const original = hosts.map((host) => host.style.getPropertyValue(property))

    expect(original.every((path) => path.startsWith('path("M'))).toBe(true)

    width = 160
    act(() => root.render(<Fixture corners={{ radius: 24, curve: 'squircle' }} />))
    expect(hosts.every((host, i) => host.style.getPropertyValue(property) !== original[i])).toBe(
      true,
    )

    act(() => root.render(<Fixture />))
    expect([...node.querySelectorAll('[id^="corner-"]')]).toEqual(hosts)
    expect(hosts.every((host) => !host.style.getPropertyValue(property))).toBe(true)
    expect(hosts.every((host) => !host.classList.contains('vx-corner-host'))).toBe(true)
    expect(hosts[0].style.clipPath).toBe(clipPath)
    expect(ref.mock.calls).toEqual([[hosts[0]]])
  } finally {
    act(() => root.unmount())
    node.remove()
    widthMock.mockRestore()
    heightMock.mockRestore()
  }
})
