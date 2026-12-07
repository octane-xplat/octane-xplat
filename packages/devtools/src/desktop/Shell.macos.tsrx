/** @jsxImportSource @octane-xplat/jsx */
// Desktop shell — owns discovery-record polling and the single window's
// waiting/picking/targeted states. `xplat devtools` passes the app it was
// launched from as preferredRoot; the apps/devtools harness passes null.
import '../panel/styles.ts'
import { useEffect, useRef, useState } from 'octane'
import { Center, Pressable, ScrollableArea, Text, VStack } from '@octane-xplat/ui'
import { NSURL, NSWorkspace } from '@octane-xplat/platform/macos'
import { ProjectBar } from '../panel/ProjectBar.tsrx'

import { listDevtoolsServers, nwDevSocket } from '../macos/index.macos.ts'
import type { ListedDevtoolsServer } from '../macos/index.macos.ts'
import { App } from '../panel/index.ts'
import { autoTarget } from './target.ts'
import type { DevtoolsShellProps } from './Shell.ts'
import panelPlugins from 'virtual:octane-devtools-panels'

export type { DevtoolsShellProps } from './Shell.ts'

const POLL_MS = 2000

function basename(path: string): string {
  const parts = path.split('/').filter(Boolean)

  return parts[parts.length - 1] ?? path
}

export function Shell(props: DevtoolsShellProps) @{
  const [records, setRecords] = useState<ListedDevtoolsServer[]>([])
  const [target, setTarget] = useState<ListedDevtoolsServer | null>(null)
  // Mirrors of rendered state for the poll/selftest closures.
  const recordsRef = useRef<ListedDevtoolsServer[]>([])
  const targetRef = useRef<ListedDevtoolsServer | null>(null)
  // Once a project is chosen, polling follows its restarts.
  const autoPick = useRef(true)
  const projectPath = target?.appRoot ?? props.preferredRoot
  const revealProject = (path: string) =>
    NSWorkspace.sharedWorkspace.activateFileViewerSelectingURLs([NSURL.fileURLWithPath(path)])

  const choose = (record: ListedDevtoolsServer) => {
    autoPick.current = false
    targetRef.current = record
    setTarget(record)
  }

  useEffect(() => {
    const scan = () => {
      let next: ListedDevtoolsServer[]

      try {
        next = listDevtoolsServers()
      } catch (error) {
        console.error('[devtools] record scan failed', error)
        return
      }

      recordsRef.current = next
      setRecords(next)

      const current = targetRef.current

      if (current) {
        // Same key with a new instanceId is a server restart — reconnect the
        // panel in place; a vanished record keeps App mounted on its
        // disconnected state rather than bouncing to the picker.
        const again = next.find((record) => record.key === current.key)

        if (again && again.instanceId !== current.instanceId) {
          targetRef.current = again
          setTarget(again)
        }

        return
      }

      if (autoPick.current) {
        const chosen = autoTarget(next, props.preferredRoot)

        if (chosen) {
          autoPick.current = false
          targetRef.current = chosen
          setTarget(chosen)
        }
      }
    }

    scan()

    const timer = setInterval(scan, POLL_MS)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    props.onTitle?.(projectPath ? `devtools — ${basename(projectPath)}` : 'devtools')
  }, [projectPath])

  useEffect(() => {
    if (props.selftest) {
      props.selftest.pick = (index: number) => {
        const record = recordsRef.current[index]

        if (record && (!props.preferredRoot || autoTarget([record], props.preferredRoot))) {
          choose(record)
        }
      }
    }
  }, [])

  <VStack className="dt-root">
    @if (projectPath && !target) {
      <ProjectBar
        path={projectPath}
        onKeepOnTop={props.onKeepOnTop}
        onReveal={revealProject}
      />
    }
    @if (target !== null) {
      <VStack className="dt-targeted">
        <App
          key={target.key}
          record={target}
          socket={nwDevSocket}
          plugins={panelPlugins}
          initialTab={props.initialTab}
          registerCommand={props.registerCommand}
          onPresent={props.onPresent}
          projectBar={{
            path: target.appRoot,
            onKeepOnTop: props.onKeepOnTop,
            onReveal: revealProject,
          }}
        />
      </VStack>
    } @else if (props.preferredRoot) {
      <Center style={{ flex: 1 }}>
        <Text className="dt-empty">
          Waiting for this project’s dev server. Run xplat dev to connect.
        </Text>
      </Center>
    } @else if (records.length === 0) {
      <Center style={{ flex: 1 }}>
        <Text className="dt-empty">No xplat dev servers running</Text>
      </Center>
    } @else {
      <ScrollableArea className="dt-main">
        <VStack className="dt-content">
          <Text className={['dt-heading', 'dt-heading-first']}>Select a dev server</Text>
          @for (const record of records; key `${record.key}:${record.instanceId}`) {
            <Pressable className="dt-pick-row" onPress={() => choose(record)}>
              <VStack>
                <Text className="dt-pick-name">{basename(record.appRoot)}</Text>
                <Text className="dt-pick-path">{record.appRoot}</Text>
              </VStack>
            </Pressable>
          }
        </VStack>
      </ScrollableArea>
    }
  </VStack>
}
