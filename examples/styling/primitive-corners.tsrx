import { Badge, Button, Card, Stack, Text } from '@octane-xplat/ui'

export function TripActions(props: { save: () => void }) {
  return (
    <Card corners={24} variant="muted" padding={4} style={{ overflow: 'hidden' }}>
      {/* 1. Shape the panel and keep the contents inside its edges. */}
      <Text>Weekend in Kyoto</Text>

      {/* 2. Use the same curve on an existing view or control. */}
      <Stack corners={12} gap={2} style={{ backgroundColor: '#dbeafe', padding: 8 }}>
        <Badge corners={8}>Draft</Badge>
        <Button
          corners={{ radius: 10, curve: 'squircle', smoothing: 0.6 }}
          label="Save trip"
          variant="primary"
          onPress={props.save}
        />
      </Stack>
    </Card>
  )
}
