import { Button, Card, Text, View } from '@octane-xplat/ui'

export function TripActions(props: { save: () => void }) {
  return (
    <Card corners={24} variant="muted" padding={4}>
      {/* 1. Shape the panel and keep the contents inside its edges. */}
      <Text>Weekend in Kyoto</Text>

      {/* 2. Use the same curve on an existing view or control. */}
      <View corners={12} style={{ backgroundColor: '#dbeafe', padding: 8 }}>
        <Button
          corners={{ radius: 10, curve: 'squircle', smoothing: 0.6 }}
          label="Save trip"
          variant="primary"
          onPress={props.save}
        />
      </View>
    </Card>
  )
}
