import test from 'node:test'
import { runGtkUiFixture } from './gjs-ui-fixture.mts'

test('GTK Mason corners shape the surface and clip children only on request', (t) =>
  runGtkUiFixture(t, {
    stem: 'ui-smooth-corners',
    marker: 'GTK_SMOOTH_CORNERS',
    title: 'Octane GTK Smooth Corners test',
    minChecks: { properties: 70, os: 72 },
  }))
