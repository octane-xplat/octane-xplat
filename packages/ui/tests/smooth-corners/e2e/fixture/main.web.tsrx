/** @jsxImportSource @octane-xplat/jsx/dom */
import { createRoot, useState } from 'octane'
import { Button, SmoothCorners } from '@octane-xplat/ui'
import './style.css'

function App() @{
  const [overflow, setOverflow] = useState<'visible' | 'hidden' | undefined>()
  const [classClip, setClassClip] = useState(false)
  const [layeredClip, setLayeredClip] = useState(false)
  const [wide, setWide] = useState(false)
  const [clicks, setClicks] = useState(0)
  const [hasFocusPill, setHasFocusPill] = useState(true)
  const [focusPillPresses, setFocusPillPresses] = useState(0)
  const [layout, setLayout] = useState<'block' | 'flex' | 'grid'>('block')

  return (
    <div onKeyDown={(event) => {
      if (event.key === 'Delete') {
        setHasFocusPill(false)
      }
    }}>
      <button id="hide" onClick={() => setOverflow('hidden')}>
        Hide
      </button>
      <button id="show" onClick={() => setOverflow('visible')}>
        Show
      </button>
      <button id="reset" onClick={() => setOverflow(undefined)}>
        Reset
      </button>
      <button id="resize" onClick={() => setWide(!wide)}>
        Resize
      </button>
      <button id="class-clip" onClick={() => setClassClip(!classClip)}>
        Toggle class
      </button>
      <button id="class-clip-layered" onClick={() => setLayeredClip(!layeredClip)}>
        Toggle layered class
      </button>
      <div style={{ width: 400 }}>
        <SmoothCorners
          id="percent"
          corners={24}
          style={{ width: '50%', height: 100, padding: 8, backgroundColor: '#fff' }}
        />
      </div>
      <SmoothCorners id="class-only" className="panel" corners={24} />
      <div style={{ paddingBottom: 24 }}>
        <SmoothCorners
          id="transformed"
          className="panel"
          corners={24}
          style={{ transform: 'scale(1.2)', opacity: 0.5 }}
        />
      </div>
      <output id="clicks">{clicks}</output>
      <button id="layout-block" onClick={() => setLayout('block')}>
        Block
      </button>
      <button id="layout-flex" onClick={() => setLayout('flex')}>
        Flex
      </button>
      <button id="layout-grid" onClick={() => setLayout('grid')}>
        Grid
      </button>
      <SmoothCorners
        id="layout-panel"
        corners={{ radius: 12 }}
        className={['layout-panel', layout !== 'block' && `layout-${layout}`]}
        style={{ gap: 8 }}
      >
        <div id="layout-first" className="layout-child" />
        <div id="layout-second" className="layout-child" />
      </SmoothCorners>
      <SmoothCorners
        id="panel"
        className={['panel', classClip && 'clip-children', layeredClip && 'clip-layered']}
        corners={{ radius: 24 }}
        border={{ width: 3, color: '#0000ff' }}
        shadow={{ blur: 8, color: '#000000', spread: 2 }}
        style={{ overflow, width: wide ? 260 : 200 }}
      >
        <button id="badge" onClick={() => setClicks(clicks + 1)}>
          Badge
        </button>
        <span>Content</span>
      </SmoothCorners>
      <Button id="pill" corners={999} label="Pill" />
      <input id="before-focus-pill" />
      <SmoothCorners
        id="focus-panel"
        className="focus-panel"
        corners={1000}
        web={{ focusRing: true }}
        style={{ width: 150, height: 40, overflow: 'hidden', backgroundColor: '#dbeafe' }}
      >
        @if (hasFocusPill) {
          <Button
            id="focus-pill"
            label="Save"
            onPress={() => setFocusPillPresses((count) => count + 1)}
            style={{ width: '100%', height: '100%', backgroundColor: 'transparent' }}
          />
        }
      </SmoothCorners>
      <input id="after-focus-pill" />
      <output id="focus-pill-presses">{focusPillPresses}</output>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
