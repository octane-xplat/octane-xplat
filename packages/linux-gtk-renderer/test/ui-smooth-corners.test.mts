import test from 'node:test'
import { runGtkUiFixture } from './gjs-ui-fixture.mts'

test('GTK Mason corners shape the surface and clip children only on request', (t) =>
  runGtkUiFixture(t, {
    stem: 'ui-smooth-corners',
    marker: 'GTK_SMOOTH_CORNERS',
    minChecks: 31,
    input: false,
  }))
