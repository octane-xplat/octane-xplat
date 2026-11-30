export const scenarios = [
  { value: 'live', label: 'Connected' },
  { value: 'single', label: 'Connected · 1 session' },
  { value: 'crowded', label: 'Connected · 24 sessions' },
  { value: 'empty', label: 'Connected without targets' },
  { value: 'connecting', label: 'Connecting' },
  { value: 'closed', label: 'Disconnected' },
] as const

export const logRates = [
  { value: 0, label: 'Paused' },
  { value: 1, label: '1 row / second' },
  { value: 100, label: '100 rows / second' },
] as const

export type Scenario = (typeof scenarios)[number]['value']
export type PreviewCommand = 'burst' | 'inspect' | 'drop'

export interface PreviewSettings {
  scenario: Scenario
  logsPerSecond: (typeof logRates)[number]['value']
  slowActions: boolean
  failActions: boolean
}

export const defaultSettings: PreviewSettings = {
  scenario: 'live',
  logsPerSecond: 1,
  slowActions: false,
  failActions: false,
}

export type PreviewMessage =
  | { type: 'settings'; settings: PreviewSettings; reset?: boolean }
  | { type: PreviewCommand }

export function scenarioHasTargets(scenario: Scenario): boolean {
  return scenario === 'live' || scenario === 'single' || scenario === 'crowded'
}

export function parsePreviewMessage(data: unknown): PreviewMessage | undefined {
  if (typeof data !== 'object' || data === null || !('type' in data)) {
    return
  }

  if (data.type === 'burst' || data.type === 'inspect' || data.type === 'drop') {
    return { type: data.type }
  }

  if (data.type !== 'settings' || !('settings' in data)) {
    return
  }

  const settings = data.settings

  if (typeof settings !== 'object' || settings === null) {
    return
  }

  const scenario =
    'scenario' in settings && scenarios.find(({ value }) => value === settings.scenario)

  const logRate =
    'logsPerSecond' in settings && logRates.find(({ value }) => value === settings.logsPerSecond)

  if (
    scenario &&
    logRate &&
    'slowActions' in settings &&
    typeof settings.slowActions === 'boolean' &&
    'failActions' in settings &&
    typeof settings.failActions === 'boolean'
  ) {
    return {
      type: 'settings',
      settings: {
        scenario: scenario.value,
        logsPerSecond: logRate.value,
        slowActions: settings.slowActions,
        failActions: settings.failActions,
      },
      reset: 'reset' in data && data.reset === true,
    }
  }
}
