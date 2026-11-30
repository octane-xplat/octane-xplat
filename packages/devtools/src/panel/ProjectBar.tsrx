/** @jsxImportSource @octane-xplat/jsx */
import { useState } from 'octane'
import {
  copyText,
  DropdownMenu,
  HStack,
  IconButton,
  Text,
  type HStackProps,
} from '@octane-xplat/ui'
import './icons.ts'

export interface ProjectBarProps {
  path: string
  titleContent?: HStackProps['children']
  onReveal?: (path: string) => void
  onKeepOnTop?: (pinned: boolean) => void
}

export function ProjectBar(props: ProjectBarProps) @{
  const [pinned, setPinned] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const name = props.path.split('/').filter(Boolean).at(-1) ?? props.path
  const items = [
    ...(props.onReveal
      ? [
          {
            type: 'action' as const,
            key: 'reveal',
            label: 'Show in Finder',
            icon: 'devtools-folder',
            onSelect: () => props.onReveal?.(props.path),
          },
        ]
      : []),
    {
      type: 'action' as const,
      key: 'copy',
      label: 'Copy project path',
      icon: 'devtools-copy',
      onSelect: async () =>
        setCopyStatus((await copyText(props.path)) ? 'Path copied' : 'Could not copy path'),
    },
  ]

  <HStack className="dt-project-bar">
    {props.titleContent ?? (
      <Text className="dt-project-name" maxLines={1}>
        {name}
      </Text>
    )}
    <DropdownMenu
      menuWidth={140}
      menuClassName="dt-compact-menu"
      alignment="start"
      button={{
        label: 'Project actions',
        tooltip: 'Project actions',
        icon: 'devtools-dots',
        isIconOnly: true,
        size: 'sm',
        variant: 'ghost',
      }}
      {items}
    />
    <Text className="dt-project-feedback" accessibilityLiveRegion="polite">
      {copyStatus}
    </Text>
    @if (props.onKeepOnTop) {
      <IconButton
        icon="devtools-pin"
        variant="ghost"
        size="sm"
        label="Keep on top"
        tooltip="Keep on top"
        accessibilityState={{ pressed: pinned }}
        className={pinned && 'dt-project-pinned'}
        onPress={() => {
          setPinned(!pinned)
          props.onKeepOnTop?.(!pinned)
        }}
      />
    }
  </HStack>
}
