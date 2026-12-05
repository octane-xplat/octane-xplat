import "core-js/modules/web.url.constructor.js"
import "core-js/modules/web.url.can-parse.js"
import "core-js/modules/web.url.parse.js"
import { AbortController, AbortSignal } from 'abort-controller/dist/abort-controller.js'

// Shared AppKit host capability. Preserve a provider installed by the runtime.
// This engine supplies the abort-event/aborted subset used by Octane requests.
globalThis.AbortController ??= AbortController
globalThis.AbortSignal ??= AbortSignal
